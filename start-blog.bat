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
rem Node can be a normal system install, or bundled inside WorkBuddy.
rem WorkBuddy only injects its bundled node into its own processes, so a
rem .bat started by double-click (from explorer.exe) cannot see it via PATH.
rem Probe the common locations and, if found there, add that folder to PATH
rem for this process so both node and npm.cmd become available.
set "NODE_EXE="
where node >nul 2>nul
if not errorlevel 1 goto :node_on_path

if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
if defined NODE_EXE goto :node_dir_ready
if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles(x86)%\nodejs\node.exe"
if defined NODE_EXE goto :node_dir_ready
if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE_EXE=%LOCALAPPDATA%\Programs\nodejs\node.exe"
if defined NODE_EXE goto :node_dir_ready

rem WorkBuddy bundles node under a version-named folder; newest name first
for /f "delims=" %%d in ('dir /b /ad /o-n "%USERPROFILE%\.workbuddy\binaries\node\versions" 2^>nul') do (
    if not defined NODE_EXE if exist "%USERPROFILE%\.workbuddy\binaries\node\versions\%%d\node.exe" set "NODE_EXE=%USERPROFILE%\.workbuddy\binaries\node\versions\%%d\node.exe"
)
if defined NODE_EXE goto :node_dir_ready

rem nvm-for-Windows style layout
for /f "delims=" %%d in ('dir /b /ad /o-n "%APPDATA%\nvm" 2^>nul') do (
    if not defined NODE_EXE if exist "%APPDATA%\nvm\%%d\node.exe" set "NODE_EXE=%APPDATA%\nvm\%%d\node.exe"
)
if defined NODE_EXE goto :node_dir_ready

echo   [ERROR] Node.js was not found on this machine.
echo   Install Node 22 or newer from https://nodejs.org/ then run this again.
echo.
pause
exit /b 1

:node_on_path
goto :node_version_check

:node_dir_ready
for %%p in ("%NODE_EXE%") do set "NODE_DIR=%%~dpp"
set "PATH=%NODE_DIR%;%PATH%"
echo   Node found at: %NODE_EXE%

:node_version_check
for /f "tokens=1 delims=v." %%a in ('node -v') do set "NODE_MAJOR=%%a"
if not defined NODE_MAJOR set "NODE_MAJOR=0"
if %NODE_MAJOR% LSS 22 (
    echo   [ERROR] Node 22 or newer is required, found major version %NODE_MAJOR%.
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
