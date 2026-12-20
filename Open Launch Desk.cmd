@echo off
setlocal
cd /d "%~dp0"
node operator/open.mjs
if errorlevel 1 pause
