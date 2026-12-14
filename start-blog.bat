@echo off
setlocal
title Pirrorism Blog

rem ============================================================
rem  Pirrorism Blog - launcher
rem
rem  Double-click to run. The script locates its own folder, so it
rem  works no matter where you start it from.
rem
rem  PORT HANDLING
rem  4321 (dev) and 4322 (preview) are only preferences. If a port
rem  is already taken - for example an older dev server is still
rem  running - the script walks forward and uses the first free one,
rem  then opens the browser on that exact port. The URL printed in
rem  the console is always the one that really works.
rem
rem  NOTE: This file is intentionally pure ASCII with CRLF line
rem  endings. Windows cmd.exe reads .bat files using the console
rem  code page (936 on this machine), so Chinese text or LF line
rem  endings here would garble and break the script.
rem  If you edit it, keep it ASCII and keep CRLF endings.
rem ============================================================

rem ---------- helper modes (the script re-invokes itself) ----------
rem  --wait-open PORT   poll until PORT accepts a TCP connection, then
rem                     open the browser. Runs minimized in its own
rem                     window so the slow start does not block the menu.
rem  --free-port PORT   print the first free port at or above PORT.
if /i "%~1"=="--wait-open" goto :wait_open
if /i "%~1"=="--free-port" goto :probe_port

set "DEV_PORT=4321"
set "PREVIEW_PORT=4322"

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
for /f "delims=" %%v in ('node -v') do set "NODE_VERSION=%%v"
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
call :find_free_port %DEV_PORT%
if errorlevel 1 goto menu
set "PORT=%FREE_PORT%"
echo   Dev server: http://localhost:%PORT%/
echo   Press Ctrl + C to stop the server.
echo.
start "" /min cmd /c ""%~f0" --wait-open %PORT%"
call npm run dev -- --port %PORT% --host 127.0.0.1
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
rem Astro keeps a per-project registry of preview servers. A stale entry
rem makes every new preview die with "Another astro preview server is
rem already running", which looks exactly like a wrong port. Clear it first.
call npx astro preview stop >nul 2>nul
call :find_free_port %PREVIEW_PORT%
if errorlevel 1 goto menu
set "PORT=%FREE_PORT%"
echo   Preview server: http://localhost:%PORT%/
echo   Press Ctrl + C to stop the server.
echo.
start "" /min cmd /c ""%~f0" --wait-open %PORT%"
call npm run preview -- --port %PORT% --host 127.0.0.1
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

rem ---------- shared: first free TCP port at or above %1 ----------
:find_free_port
set "TRY_PORT=%~1"
set "PORT_TRIES=0"
:find_free_port_loop
if %PORT_TRIES% GEQ 20 (
    echo   [ERROR] No free port between %~1 and %TRY_PORT%.
    echo           Close the program holding it, then try again.
    echo.
    pause
    exit /b 1
)
netstat -ano -p tcp | findstr /C:":%TRY_PORT% " | findstr /C:"LISTENING" >nul 2>nul
if errorlevel 1 (
    set "FREE_PORT=%TRY_PORT%"
    exit /b 0
)
set /a TRY_PORT+=1
set /a PORT_TRIES+=1
goto :find_free_port_loop

rem ---------- helper: --free-port ----------
:probe_port
call :find_free_port %~2
if errorlevel 1 exit /b 1
echo %FREE_PORT%
exit /b 0

rem ---------- helper: --wait-open ----------
:wait_open
set "WAIT_PORT=%~2"
echo   Waiting for http://localhost:%WAIT_PORT%/ to answer...
powershell -NoProfile -Command "$p=%WAIT_PORT%; for($i=0;$i -lt 60;$i++){ try{ $c=New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1',$p); $c.Close(); exit 0 }catch{ Start-Sleep -Milliseconds 700 } }; exit 1" >nul 2>nul
if errorlevel 1 (
    echo   [WARN] Nothing is listening on port %WAIT_PORT% after 45s.
    exit /b 1
)
start "" "http://localhost:%WAIT_PORT%/"
exit /b 0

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
