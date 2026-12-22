@echo off
setlocal
cd /d "%~dp0"
if not defined MED_HOME set "MED_HOME=E:\MedLab02"
set "JAVA_HOME=%MED_HOME%\jdk17.0.21_1"
if not defined MED_OPEN set "MED_OPEN=1"
if not exist frontend\node_modules\vite call npm.cmd ci --prefix frontend --no-audit --no-fund
if errorlevel 1 goto error
if "%MED_SCALE%"=="1" (
  call npm.cmd run build --prefix frontend -- --outDir target/scale
) else (
  call npm.cmd run build --prefix frontend
)
if errorlevel 1 goto error
call "%MED_HOME%\maven\bin\mvn.cmd" -q -f backend/medical-b/pom.xml test-compile dependency:build-classpath -Dmdep.outputFile=target/cp.txt
if errorlevel 1 goto error
python -X utf8 frontend/integration.py
if not errorlevel 1 exit /b 0
:error
echo Check MySQL on port 3318 and the local environment in frontend/README.md
pause
exit /b 1
