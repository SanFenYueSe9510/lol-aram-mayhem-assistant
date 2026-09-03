@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"

set "LOGDIR=%~dp0data\logs"
set "LOGFILE=%LOGDIR%\bootstrap.log"
mkdir "%LOGDIR%" 2>nul

call :log "================= Bootstrap Start ================="

where node >nul 2>nul
if errorlevel 1 (
    call :log "Node.js not found. Trying winget install for Node.js LTS."
    where winget >nul 2>nul
    if errorlevel 1 (
        call :log "winget not found. Install Node.js LTS manually from https://nodejs.org/" ERROR
        pause
        exit /b 1
    )

    winget install OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements --silent >> "%LOGFILE%" 2>&1
    if errorlevel 1 (
        call :log "winget failed to install Node.js." ERROR
        pause
        exit /b 1
    )

    set "NODE_PATH=%ProgramFiles%\nodejs"
    if exist "%NODE_PATH%\node.exe" set "PATH=%NODE_PATH%;%PATH%"
)

where node >nul 2>nul
if errorlevel 1 (
    call :log "Node.js is still missing from PATH. Retry or install it manually." ERROR
    pause
    exit /b 1
)

for /f "delims=" %%I in ('node -v 2^>nul') do set "NODE_VER=%%I"
call :log "Node.js detected: !NODE_VER!"

call :log "Setting npm registry to npmmirror..."
npm config set registry https://registry.npmmirror.com >> "%LOGFILE%" 2>&1
if errorlevel 1 (
    call :log "Failed to set npm registry." ERROR
    pause
    exit /b 1
)

for /f "delims=" %%I in ('npm config get registry 2^>nul') do set "NPM_REG=%%I"
call :log "npm registry = !NPM_REG!"

call :log "Checking dependency completeness..."

where node >nul 2>nul
if errorlevel 1 (
    call :log "Node.js is still missing from PATH. Retry or install it manually." ERROR
    pause
    exit /b 1
)

for /f "delims=" %%I in ('node -v 2^>nul') do set "NODE_VER=%%I"
call :log "Node.js detected: !NODE_VER!"

set "NEED_INSTALL=0"
if not exist "%~dp0node_modules" set "NEED_INSTALL=1"
if not exist "%~dp0node_modules\electron\dist\electron.exe" set "NEED_INSTALL=1"

if "!NEED_INSTALL!"=="0" (
    call :log "node_modules is complete. Skipping install."
) else (
    call :log "Dependencies missing or incomplete (e.g. electron binary missing after copying the project)."
    call :log "Installing (this needs Internet / npmmirror) ..."
    call npm install --loglevel=warn >> "%LOGFILE%" 2>&1
    if errorlevel 1 (
        call :log "npm install failed. If this PC is offline, copy the whole project folder (with node_modules) from the online PC instead." ERROR
        pause
        exit /b 1
    )
)

for /f "delims=" %%I in ('node -p "require('./node_modules/electron/package.json').version" 2^>nul') do set "ELECTRON_VER=%%I"
if defined ELECTRON_VER call :log "Electron detected: !ELECTRON_VER!"

call :log "Starting Hex Mayhem Assistant (Hex Mayhem)..."
call npm start >> "%LOGFILE%" 2>&1
if errorlevel 1 (
    call :log "Application failed to start." ERROR
    pause
    exit /b 1
)
exit /b 0

:log
set "LEVEL=INFO"
if "%~2"=="ERROR" set "LEVEL=ERROR"
if "%~2"=="WARN" set "LEVEL=WARN"
>> "%LOGFILE%" echo [%time%] [%LEVEL%] %~1
if "%~2"=="ERROR" (
    echo [%time%] [%LEVEL%] %~1
) else (
    echo [%time%] [%LEVEL%] %~1
)
exit /b 0
