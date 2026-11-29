@echo off
chcp 65001 >nul
cd /d "%~dp0"

rem ダブルクリックだと fnm の PATH が入らないので、ここで読み込む
where node >nul 2>nul
if errorlevel 1 (
  where fnm >nul 2>nul && (
    for /f "tokens=*" %%z in ('fnm env --shell cmd') do call %%z
  )
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js が見つかりませんでした。https://nodejs.org/ から入れてください。
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo 初回なので依存を入れます...
  where pnpm >nul 2>nul && (call pnpm install) || (call npm install)
)
node ehoumaki.mjs
echo.
pause
