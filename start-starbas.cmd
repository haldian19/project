@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel%==0 (
  echo Menjalankan Starbas POS dengan Node dari PATH...
  node server\index.js
  goto :end
)

set "PORTABLE_NODE=C:\Users\HP\AppData\Local\Temp\opencode\node-portable\node-v26.14.0-win-x64\node.exe"
if exist "%PORTABLE_NODE%" (
  echo Menjalankan Starbas POS dengan Node portabel...
  "%PORTABLE_NODE%" server\index.js
  goto :end
)

echo.
echo [ERROR] Node.js 24+ tidak ditemukan.
echo Instal Node.js dari https://nodejs.org/ (versi 24 atau lebih baru), lalu buka terminal baru.
echo Setelah itu jalankan: npm install ^&^& npm start
echo.
pause
exit /b 1

:end
if errorlevel 1 pause
