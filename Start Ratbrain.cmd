@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" goto setup
if not exist "node_modules\playwright-core" goto setup
node tools/open.mjs
if errorlevel 1 pause
exit /b
:setup
echo Ratbrain needs the local runtime. See README.md for the one-time installation steps.
pause
