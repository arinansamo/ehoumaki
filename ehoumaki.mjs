#!/usr/bin/env node
// ingredients/(具材)フォルダの言語比率を、GitHub と同じ色でターミナルに描く
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";

const LINGUIST =
  "https://raw.githubusercontent.com/github-linguist/linguist/main/lib/linguist/languages.yml";
const DIR = join(fileURLToPath(new URL(".", import.meta.url)), "ingredients");
const WIDTH = 60;

// 言語定義: linguist の最新を取りに行き、取れたら控えの colors.json も更新。だめなら控えを使う
async function getDefs() {
  const file = new URL("./colors.json", import.meta.url);
  try {
    const res = await fetch(LINGUIST);
    if (!res.ok) throw new Error(String(res.status));
    const defs = {};
    for (const [name, d] of Object.entries(parseYaml(await res.text()))) {
      defs[name] = { c: d.color?.toLowerCase(), t: d.type, e: d.extensions ?? [], f: d.filenames ?? [] };
    }
    try { writeFileSync(file, JSON.stringify(defs)); } catch {}
    return defs;
  } catch {
    return JSON.parse(readFileSync(file, "utf8"));
  }
}

// 拡張子で言語に振り分けてバイト数を合計(GitHub の帯と同じく programming/markup だけ)
function count(dir, defs) {
  // 拡張子がかぶるもの(.md など)は、よく使われる方を優先
  const PREFER = { ".md": "Markdown", ".h": "C", ".pl": "Perl", ".m": "Objective-C", ".ts": "TypeScript",
    ".yml": "YAML", ".yaml": "YAML", ".json": "JSON", ".txt": "Text", ".sql": "SQL", ".inc": "PHP", ".cs": "C#",
    ".v": "Verilog", ".r": "R", ".fs": "F#", ".l": "Lex", ".asm": "Assembly", ".html": "HTML", ".xml": "XML" };
  const byExt = new Map(Object.entries(PREFER)), byName = new Map();
  for (const [name, d] of Object.entries(defs)) {
    for (const e of d.e) if (!byExt.has(e.toLowerCase())) byExt.set(e.toLowerCase(), name);
    for (const f of d.f) if (!byName.has(f)) byName.set(f, name);
  }
  const out = {}, names = {};
  // 1行目のコメントを具材名として読む(例: "# 酢飯" → 酢飯)
  const nameOf = (p) => readFileSync(p, "utf8").split("\n")[0].replace(/^\s*(<!--|\/\/|[#;\/])\s*/, "").replace(/\s*-->\s*$/, "").trim();
  const walk = (d) => {
    for (const ent of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, ent.name);
      if (ent.isDirectory()) { walk(p); continue; }
      const lang = byName.get(basename(p)) ?? byExt.get(extname(p).toLowerCase());
      if (lang && ["programming", "markup"].includes(defs[lang]?.t)) {
        out[lang] = (out[lang] ?? 0) + statSync(p).size;
        (names[lang] ??= []).push(nameOf(p));
      }
    }
  };
  walk(dir);
  return { out, names };
}

const BANNER = [
  "███████ ██   ██  ██████  ██    ██ ███    ███  █████  ██   ██ ██",
  "██      ██   ██ ██    ██ ██    ██ ████  ████ ██   ██ ██  ██  ██",
  "█████   ███████ ██    ██ ██    ██ ██ ████ ██ ███████ █████   ██",
  "██      ██   ██ ██    ██ ██    ██ ██  ██  ██ ██   ██ ██  ██  ██",
  "███████ ██   ██  ██████   ██████  ██      ██ ██   ██ ██   ██ ██",
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const bg = (hex) => `\x1b[48;2;${rgb(hex).join(";")}m`;
const fg = (hex) => `\x1b[38;2;${rgb(hex).join(";")}m`;
const RESET = "\x1b[0m";

if (!existsSync(DIR)) { console.error(`\n ingredients フォルダがありません: ${DIR}\n`); process.exit(1); }
const defs = await getDefs();
const { out: langs, names } = count(DIR, defs);
const total = Object.values(langs).reduce((a, b) => a + b, 0);
if (!total) { console.log("\n ingredients に具材(言語として数えられるファイル)がありません\n"); process.exit(0); }

const rows = Object.entries(langs)
  .map(([name, bytes]) => ({ name, pct: (bytes / total) * 100, color: defs[name]?.c ?? "#cccccc", food: names[name].join("・") }))
  .sort((a, b) => b.pct - a.pct);

// バー: 最大剰余法で幅を配分。0.x% でも最低1マスは見えるようにする
const cells = rows.map((r) => Math.max(1, Math.floor((r.pct / 100) * WIDTH)));
let rest = WIDTH - cells.reduce((a, b) => a + b, 0);
const order = rows.map((r, i) => [i, ((r.pct / 100) * WIDTH) % 1]).sort((a, b) => b[1] - a[1]);
for (let k = 0; rest > 0; k = (k + 1) % order.length, rest--) cells[order[k][0]]++;
while (rest < 0) { const i = cells.indexOf(Math.max(...cells)); cells[i]--; rest++; }

const nameW = Math.max(...rows.map((r) => r.name.length));
console.log("\n" + BANNER.map((l) => " " + l).join("\n"));
console.log("\n " + rows.map((r, i) => bg(r.color) + " ".repeat(cells[i])).join("") + RESET + "\n");
for (const r of rows) {
  console.log(` ${fg(r.color)}●${RESET} ${r.name.padEnd(nameW)} ${r.pct.toFixed(1).padStart(5)}%  ${r.color}  ${r.food}`);
}
console.log();
