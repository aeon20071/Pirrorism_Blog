@echo off
setlocal
title Pirrorism Blog

rem ============================================================
rem  Pirrorism Blog - one launcher for site + admin
rem
rem  Double-click and pick a mode. The script starts the local
rem  admin service (admin/server.mjs) automatically, so the site
rem  and the admin panel come up together from this single file.
rem
rem  PORTS
rem  - dev site      4321
rem  - preview site  4331
rem  - admin         4322
rem  Each is only a preference: if a port is taken, the script
rem  walks forward to the first free one. The admin port is also
rem  exported as PUBLIC_COMMENTS_API for the site process, so the
rem  comment box keeps working even when the admin port shifts.
rem
rem  The admin service runs in its own minimized window titled
rem  "Pirrorism Blog - Admin". Close that window to stop it.
rem
rem  TESTING FLAGS (not for daily use)
rem  --dev | --preview | --admin-only   jump straight to a mode
rem  --no-open                          do not open browser tabs
rem  --free-port N                      print first free port >= N
rem  --wait-open FRONT [ADMIN] [noopen] wait for ports, open tabs
rem
rem  NOTE: This file is intentionally pure ASCII with CRLF line
rem  endings. Windows cmd.exe reads .bat files using the console
rem  code page (936 on this machine), so Chinese text or LF line
rem  endings here would garble and break the script.
rem  If you edit it, keep it ASCII and keep CRLF endings.
rem ============================================================

if /i "%~1"=="--wait-open" goto :wait_open
if /i "%~1"=="--free-port" goto :probe_port

set "DEV_PORT=4321"
set "PREVIEW_PORT=4331"
set "ADMIN_BASE=4322"
set "RUN_MODE="
set "NO_OPEN="
set "BATCH_MODE="

if /i "%~1"=="--dev" set "RUN_MODE=dev"
if /i "%~1"=="--preview" set "RUN_MODE=preview"
if /i "%~1"=="--admin-only" set "RUN_MODE=admin"
if /i "%~1"=="--no-open" set "NO_OPEN=1"
if /i "%~2"=="--no-open" set "NO_OPEN=1"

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
if not errorlevel 1 (
    for /f "delims=" %%p in ('where node') do if not defined NODE_EXE set "NODE_EXE=%%p"
)
if defined NODE_EXE goto :node_dir_ready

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

:node_dir_ready
for %%p in ("%NODE_EXE%") do set "NODE_DIR=%%~dpp"
set "PATH=%NODE_DIR%;%PATH%"
echo   Node found at: %NODE_EXE%
call :check_node_version
if "%VERSION_OK%"=="1" goto :node_ok

rem Astro 7 needs at least 22.23.4. A PATH install of 22.23.2 exists on this
rem machine, so when the found node is too old, prefer the newest WorkBuddy
rem bundled build (version-named folder) before giving up.
call :use_bundled_node
if "%VERSION_OK%"=="1" goto :node_ok

echo   [ERROR] Node 22.23.4 or newer is required, found %NODE_VERSION%.
echo   Install it from https://nodejs.org/ then run this again.
echo.
pause
exit /b 1

:node_ok
echo   Node version: %NODE_VERSION%
echo.
goto :node_ready_done

rem ---------- helper: read node -v and decide if it is new enough ----------
:check_node_version
for /f "tokens=1,2,3 delims=v." %%a in ('node -v') do (
    set "NODE_MAJOR=%%a"
    set "NODE_MINOR=%%b"
    set "NODE_PATCH=%%c"
)
if not defined NODE_MAJOR set "NODE_MAJOR=0"
if not defined NODE_MINOR set "NODE_MINOR=0"
if not defined NODE_PATCH set "NODE_PATCH=0"
for /f "delims=" %%v in ('node -v') do set "NODE_VERSION=%%v"
set "VERSION_OK=0"
if %NODE_MAJOR% GTR 22 set "VERSION_OK=1"
if %NODE_MAJOR% EQU 22 if %NODE_MINOR% GTR 23 set "VERSION_OK=1"
if %NODE_MAJOR% EQU 22 if %NODE_MINOR% EQU 23 if %NODE_PATCH% GEQ 4 set "VERSION_OK=1"
if %NODE_MAJOR% LSS 22 set "VERSION_OK=0"
exit /b 0

rem ---------- helper: switch to the newest WorkBuddy bundled node ----------
:use_bundled_node
set "WB_NODE="
for /f "delims=" %%d in ('dir /b /ad /o-n "%USERPROFILE%\.workbuddy\binaries\node\versions" 2^>nul') do (
    if not defined WB_NODE if exist "%USERPROFILE%\.workbuddy\binaries\node\versions\%%d\node.exe" set "WB_NODE=%USERPROFILE%\.workbuddy\binaries\node\versions\%%d\node.exe"
)
if not defined WB_NODE exit /b 0
set "NODE_EXE=%WB_NODE%"
for %%p in ("%NODE_EXE%") do set "NODE_DIR=%%~dpp"
set "PATH=%NODE_DIR%;%PATH%"
echo   Switching to bundled Node: %NODE_EXE%
call :check_node_version
exit /b 0

:node_ready_done
rem counts empty answers, so a closed/redirected stdin cannot spin forever
set "emptyCount=0"

if defined RUN_MODE (
    set "BATCH_MODE=1"
    goto :run_%RUN_MODE%
)

rem ---------- menu ----------
:menu
echo   ------------------------------------------------------------------
echo   Pirrorism Blog
echo   ------------------------------------------------------------------
echo   [1] Start site + admin      dev server, search disabled
echo   [2] Build + preview + admin full site, search enabled
echo   [3] Admin only
echo   [4] Open in VS Code
echo   [5] Open in IntelliJ IDEA
echo   [0] Quit
echo   ------------------------------------------------------------------
echo   The admin panel opens in a second tab. Its service runs in a
echo   minimized window named "Pirrorism Blog - Admin".
echo   ------------------------------------------------------------------
set "choice="
set /p choice=Type a number then press Enter: 
echo.

if "%choice%"=="1" goto :dev
if "%choice%"=="2" goto :build
if "%choice%"=="3" goto :admin_only
if "%choice%"=="4" goto :vscode
if "%choice%"=="5" goto :idea
if "%choice%"=="0" goto :end

rem Anything else, including an empty answer.
if not "%choice%"=="" set "emptyCount=0"
if "%choice%"=="" set /a emptyCount+=1
if %emptyCount% geq 5 (
    echo   No input received several times, quitting.
    goto :end
)
echo   Not a valid choice, try again.
echo.
goto :menu

rem ---------- direct mode entry ----------
:run_dev
goto :dev

:run_preview
goto :build

:run_admin
goto :admin_only

rem ---------- 1. dev server + admin ----------
:dev
call :ensure_deps
if errorlevel 1 goto :menu_or_end
call :ensure_admin
if errorlevel 1 goto :menu_or_end
call :find_free_port %DEV_PORT%
if errorlevel 1 goto :menu_or_end
set "FRONT_PORT=%FREE_PORT%"
set "PUBLIC_COMMENTS_API=http://127.0.0.1:%ADMIN_PORT%"
echo   Site (dev):  http://localhost:%FRONT_PORT%/
echo   Admin:       %ADMIN_URL%
echo   Comments API: %PUBLIC_COMMENTS_API%
echo   Press Ctrl + C in this window to stop the site.
echo.
if defined NO_OPEN goto :dev_run
start "" /min cmd /c ""%~f0" --wait-open %FRONT_PORT% %ADMIN_PORT%"
:dev_run
call npm run dev -- --port %FRONT_PORT% --host 127.0.0.1
echo.
echo   Dev server stopped. The admin window is still running;
echo   close "Pirrorism Blog - Admin" if you want to stop it too.
if defined BATCH_MODE goto :end
pause
goto :menu

rem ---------- 2. build + preview + admin ----------
:build
call :ensure_deps
if errorlevel 1 goto :menu_or_end
call :ensure_admin
if errorlevel 1 goto :menu_or_end
set "PUBLIC_COMMENTS_API=http://127.0.0.1:%ADMIN_PORT%"
echo   Building (this also builds the Pagefind search index)...
echo.
call npm run build
if errorlevel 1 (
    echo.
    echo   [ERROR] Build failed, see the output above.
    goto :menu_or_end
)
echo.
echo   Build finished, starting preview...
rem Astro keeps a per-project registry of preview servers. A stale entry
rem makes every new preview die with "Another astro preview server is
rem already running", which looks exactly like a wrong port. Clear it first.
call npx astro preview stop >nul 2>nul
call :find_free_port %PREVIEW_PORT%
if errorlevel 1 goto :menu_or_end
set "FRONT_PORT=%FREE_PORT%"
echo   Site (preview): http://localhost:%FRONT_PORT%/
echo   Admin:          %ADMIN_URL%
echo   Press Ctrl + C in this window to stop the site.
echo.
if defined NO_OPEN goto :build_run
start "" /min cmd /c ""%~f0" --wait-open %FRONT_PORT% %ADMIN_PORT%"
:build_run
call npm run preview -- --port %FRONT_PORT% --host 127.0.0.1
echo.
echo   Preview server stopped. The admin window is still running;
echo   close "Pirrorism Blog - Admin" if you want to stop it too.
if defined BATCH_MODE goto :end
pause
goto :menu

rem ---------- 3. admin only ----------
:admin_only
call :ensure_deps
if errorlevel 1 goto :menu_or_end
call :ensure_admin
if errorlevel 1 goto :menu_or_end
echo   Admin:  %ADMIN_URL%
echo   Account and password live in .env (ADMIN_PASSWORD).
echo.
if defined NO_OPEN goto :menu_or_end
start "" "%ADMIN_URL%"
if defined BATCH_MODE goto :end
pause
goto :menu

rem ---------- 4. VS Code ----------
:vscode
set "VSCODE=X:\Programs\Microsoft\Microsoft VS Code\bin\code.cmd"
if not exist "%VSCODE%" (
    echo   [INFO] VS Code was not found at:
    echo          %VSCODE%
    echo   Edit the VSCODE variable in this script, or open %CD% manually.
    echo.
    pause
    goto :menu
)
echo   Opening the project in VS Code...
start "" cmd /c ""%VSCODE%" "%CD%""
goto :menu

rem ---------- 5. IntelliJ IDEA ----------
:idea
set "IDEA=X:\Programs\JetBrains\IntelliJ IDEA 2025.2.1\bin\idea64.exe"
if not exist "%IDEA%" (
    echo   [INFO] IntelliJ IDEA was not found at:
    echo          %IDEA%
    echo   Edit the IDEA variable in this script, or open %CD% manually.
    echo.
    pause
    goto :menu
)
echo   Opening the project in IntelliJ IDEA...
start "" "%IDEA%" "%CD%"
goto :menu

rem ---------- shared: start or reuse the admin service ----------
:ensure_admin
echo   Checking admin service on port %ADMIN_BASE%...
call :admin_alive %ADMIN_BASE%
if errorlevel 1 goto :ensure_admin_start
set "ADMIN_PORT=%ADMIN_BASE%"
set "ADMIN_URL=http://127.0.0.1:%ADMIN_BASE%/"
echo   Admin already running: %ADMIN_URL%
echo.
exit /b 0

:ensure_admin_start
call :find_free_port %ADMIN_BASE%
if errorlevel 1 exit /b 1
set "ADMIN_PORT=%FREE_PORT%"
set "ADMIN_URL=http://127.0.0.1:%ADMIN_PORT%/"
echo   Starting admin service on port %ADMIN_PORT%...
start "Pirrorism Blog - Admin" /min cmd /c "node admin\server.mjs || pause"
set "ADMIN_TRIES=0"
:ensure_admin_wait
call :admin_alive %ADMIN_PORT%
if not errorlevel 1 (
    echo   Admin ready: %ADMIN_URL%
    echo.
    exit /b 0
)
set /a ADMIN_TRIES+=1
if %ADMIN_TRIES% GEQ 30 (
    echo   [ERROR] The admin service did not answer within 30 seconds.
    echo           Check the "Pirrorism Blog - Admin" window for details.
    exit /b 1
)
ping -n 2 127.0.0.1 >nul
goto :ensure_admin_wait

rem ---------- helper: is our admin alive on %1? ----------
:admin_alive
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 'http://127.0.0.1:%~1/api/comments/challenge'; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; exit 1"
if errorlevel 1 exit /b 1
exit /b 0

rem ---------- shared: first free TCP port at or above %1 ----------
:find_free_port
set "TRY_PORT=%~1"
set "PORT_TRIES=0"
:find_free_port_loop
if %PORT_TRIES% GEQ 30 (
    echo   [ERROR] No free port between %~1 and %TRY_PORT%.
    echo           Close the program holding it, then try again.
    echo.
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

rem ---------- helper: --wait-open FRONT [ADMIN] [noopen] ----------
:wait_open
set "WAIT_PORT=%~2"
set "WAIT_ADMIN=%~3"
set "WAIT_NOOPEN=%~4"
if "%WAIT_ADMIN%"=="" set "WAIT_ADMIN=%WAIT_PORT%"
echo   Waiting for the site and the admin service...
powershell -NoProfile -Command "$ports=@(%WAIT_PORT%,%WAIT_ADMIN%); foreach($p in $ports){ $ok=$false; for($i=0;$i -lt 90;$i++){ try{ $c=New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1',$p); $c.Close(); $ok=$true; break }catch{ Start-Sleep -Milliseconds 700 } }; if(-not $ok){ exit 1 } }; exit 0" >nul 2>nul
if errorlevel 1 (
    echo   [WARN] The site or the admin service did not answer in time.
    exit /b 1
)
if /i "%WAIT_NOOPEN%"=="noopen" exit /b 0
start "" "http://localhost:%WAIT_PORT%/"
start "" "http://127.0.0.1:%WAIT_ADMIN%/"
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

rem ---------- shared: bail out on error ----------
:menu_or_end
if defined BATCH_MODE goto :end
pause
goto :menu

rem ---------- quit ----------
:end
echo   Bye.
endlocal
exit /b 0
