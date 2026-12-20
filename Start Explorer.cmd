@echo off
setlocal
cd /d "%~dp0"
echo Ratbrain web exploration. Press Ctrl+C to stop.
node explore/supervise.mjs
if errorlevel 1 pause
