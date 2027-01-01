@echo off
setlocal
cd /d "%~dp0..\.." || exit /b 1
if not defined NIGHTLY_NODE set "NIGHTLY_NODE=node.exe"
if not defined NIGHTLY_BIN set "NIGHTLY_BIN=%ProgramFiles%\nodejs;%APPDATA%\npm"
set "PATH=%NIGHTLY_BIN%;%PATH%"
if not exist "test-results\guozhan\nightly" mkdir "test-results\guozhan\nightly"
"%NIGHTLY_NODE%" "tests\guozhan\nightly.mjs" --run %* >>"test-results\guozhan\nightly\launcher.log" 2>&1
exit /b %errorlevel%
