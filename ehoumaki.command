#!/bin/sh
# Mac でダブルクリックして動かす用
cd "$(dirname "$0")"
if [ ! -d node_modules ]; then
  echo "初回なので依存を入れます..."
  if command -v pnpm >/dev/null; then pnpm install; else npm install; fi
fi
node ehoumaki.mjs
echo
read -r -p "Enter で閉じます" _
