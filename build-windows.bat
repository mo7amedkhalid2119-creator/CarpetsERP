@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo =============================================
echo  Building Carpets ERP Desktop for Windows
echo =============================================
where node >nul 2>nul
if errorlevel 1 (echo ERROR: Install Node.js LTS first: https://nodejs.org/ & pause & exit /b 1)
where npm >nul 2>nul
if errorlevel 1 (echo ERROR: npm was not found. Reinstall Node.js LTS. & pause & exit /b 1)
call npm install --no-audit --no-fund
if errorlevel 1 (echo ERROR: Dependencies could not be installed. & pause & exit /b 1)
call npm run dist:win
if errorlevel 1 (echo ERROR: Windows installer build failed. & pause & exit /b 1)
echo SUCCESS: Open dist and run CarpetsERP-Setup-1.0.1.exe
pause
