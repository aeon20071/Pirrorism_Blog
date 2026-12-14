@echo off
setlocal
title Pirrorism Blog

rem ============================================================
rem  Pirrorism Blog - launcher
rem
rem  Double-click to run. The script locates its own folder,
rem  so it works no matter where you start it from.
rem
rem  NOTE: This file is intentionally pure ASCII with CRLF line
rem  endings. Windows cmd.exe reads .bat files using the console
rem  code page (936 on this machine), so Chinese text or LF line
rem  endings here would garble and break the script.
rem  If you edit it, keep it ASCII and keep CRLF endings.
rem ============================================================

cd /d "%~dp0"
echo.
echo   Project folder: %CD%
echo.

rem ---------- environment check ----------
where node >nul 2>nul
if errorlevel 1 (
    echo   [ERROR] Node.js was not found on this machine.
    echo   Install Node 22 or newer from https://nodejs.org/ then run this again.
    echo.
    pause
    exit /b 1
)

for /f "delims=" %%v in ('node -v') do set NODE_VERSION=%%v
echo   Node version: %NODE_VERSION%
echo.

rem counts empty answers, so a closed/redirected stdin cannot spin forever
set "emptyCount=0"

rem ---------- menu ----------
:menu
echo   ------------------------------------------------
echo   Pirrorism Blog
echo   ------------------------------------------------
echo   [1] Start dev server       write posts, search disabled
echo   [2] Build + preview        full site, search enabled
echo   [3] Open in VS Code
echo   [4] Open in IntelliJ IDEA
echo   [0] Quit
echo   ------------------------------------------------
set "choice="
set /p choice=Type a number then press Enter: 
echo.

if "%choice%"=="1" goto dev
if "%choice%"=="2" goto build
if "%choice%"=="3" goto vscode
if "%choice%"=="4" goto idea
if "%choice%"=="0" goto end

rem Anything else, including an empty answer.
if not "%choice%"=="" set "emptyCount=0"
if "%choice%"=="" set /a emptyCount+=1
if %emptyCount% geq 5 (
    echo   No input received several times, quitting.
    goto end
)
echo   Not a valid choice, try again.
echo.
goto menu

rem ---------- 1. dev server ----------
:dev
call :ensure_deps
if errorlevel 1 goto menu
echo   Starting the dev server...
echo   Your browser will open http://localhost:4321 in a few seconds.
echo   Press Ctrl + C to stop the server.
echo.
rem wait a few seconds before opening the browser, so Astro is up
start "" /b cmd /c "ping -n 6 127.0.0.1 >nul & start http://localhost:4321"
call npm run dev
echo.
echo   Dev server stopped.
pause
goto menu

rem ---------- 2. build + preview ----------
:build
call :ensure_deps
if errorlevel 1 goto menu
echo   Building (this also builds the Pagefind search index)...
echo.
call npm run build
if errorlevel 1 (
    echo.
    echo   [ERROR] Build failed, see the output above.
    pause
    goto menu
)
echo.
echo   Build finished, starting preview...
echo   Your browser will open http://localhost:4322 in a few seconds.
echo   Press Ctrl + C to stop the server.
echo.
start "" /b cmd /c "ping -n 6 127.0.0.1 >nul & start http://localhost:4322"
call npm run preview -- --port 4322
echo.
echo   Preview server stopped.
pause
goto menu

rem ---------- 3. VS Code ----------
:vscode
set "VSCODE=X:\Programs\Microsoft\Microsoft VS Code\bin\code.cmd"
if not exist "%VSCODE%" (
    echo   [INFO] VS Code was not found at:
    echo          %VSCODE%
    echo   Edit the VSCODE variable in this script, or open %CD% manually.
    echo.
    pause
    goto menu
)
echo   Opening the project in VS Code...
start "" cmd /c ""%VSCODE%" "%CD%""
goto menu

rem ---------- 4. IntelliJ IDEA ----------
:idea
set "IDEA=X:\Programs\JetBrains\IntelliJ IDEA 2025.2.1\bin\idea64.exe"
if not exist "%IDEA%" (
    echo   [INFO] IntelliJ IDEA was not found at:
    echo          %IDEA%
    echo   Edit the IDEA variable in this script, or open %CD% manually.
    echo.
    pause
    goto menu
)
echo   Opening the project in IntelliJ IDEA...
start "" "%IDEA%" "%CD%"
goto menu

rem ---------- shared: make sure dependencies are installed ----------
:ensure_deps
if exist "node_modules\astro\package.json" (
    echo   Dependencies are installed.
    echo.
    exit /b 0
)
echo   Dependencies are missing, running npm install (slow the first time)...
echo.
call npm install
if errorlevel 1 (
    echo.
    echo   [ERROR] npm install failed. Check your network, and make sure
    echo           your proxy software is running if you need one.
    echo.
    pause
    exit /b 1
)
echo.
echo   Dependencies installed.
echo.
exit /b 0

rem ---------- quit ----------
:end
echo   Bye.
endlocal
exit /b 0
