@echo off
cd /d "%~dp0"
if not exist .env.amap.local (
  echo AMAP_KEY=>.env.amap.local
  echo AMAP_JSCODE=>>.env.amap.local
)
start "" "http://127.0.0.1:18706/#map"
node tools/amap-local.mjs
pause
