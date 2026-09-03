$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$logsDir = Join-Path $projectRoot "data\logs"
$bootstrapLog = Join-Path $logsDir "bootstrap.log"

function Write-Log {
    param(
        [string]$Message,
        [string]$Level = "INFO"
    )

    $timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    $line = "[$timestamp] [$Level] $Message"
    New-Item -ItemType Directory -Force -Path $logsDir | Out-Null
    Add-Content -Path $bootstrapLog -Value $line -Encoding UTF8
    Write-Host $line
}

function Invoke-Step {
    param(
        [string]$Name,
        [scriptblock]$Action
    )

    Write-Log -Message "Starting: $Name"
    try {
        & $Action
        Write-Log -Message "Completed: $Name"
    }
    catch {
        Write-Log -Message "Failed: $Name -> $($_.Exception.Message)" -Level "ERROR"
        throw
    }
}

function Ensure-Node {
    $nodeCommand = Get-Command node -ErrorAction SilentlyContinue
    if ($nodeCommand) {
        $nodeVersion = & node -v
        Write-Log -Message "Node.js detected: $nodeVersion"
        return
    }

    Write-Log -Message "Node.js not found. Trying winget install for Node.js LTS." -Level "WARN"
    $wingetAvailable = Get-Command winget -ErrorAction SilentlyContinue
    if (-not $wingetAvailable) {
        throw "winget not found. Install Node.js LTS manually from https://nodejs.org/"
    }

    & winget install OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements --silent
    if ($LASTEXITCODE -ne 0) {
        throw "winget failed to install Node.js."
    }

    $machinePath = [Environment]::GetEnvironmentVariable("Path", "Machine")
    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
    $env:Path = "$machinePath;$userPath"

    $nodeCommand = Get-Command node -ErrorAction SilentlyContinue
    if (-not $nodeCommand) {
        throw "Node.js is still missing from PATH after installation."
    }

    $nodeVersion = & node -v
    Write-Log -Message "Node.js installation complete: $nodeVersion"
}

function Set-NpmRegistry {
    Write-Log -Message "Setting npm registry to npmmirror..."
    & npm config set registry https://registry.npmmirror.com
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to set npm registry."
    }

    $registry = & npm config get registry
    Write-Log -Message "npm registry = $registry"
}

function Install-AppDependencies {
    $packageJson = Join-Path $projectRoot "package.json"
    if (-not (Test-Path $packageJson)) {
        throw "package.json not found. Cannot install dependencies."
    }

    Set-Location $projectRoot
    if (-not (Test-Path (Join-Path $projectRoot "node_modules"))) {
        Write-Log -Message "node_modules not found. Installing dependencies..."
        & npm install --loglevel=warn
    }
    else {
        Write-Log -Message "node_modules already exists. Skipping install."
    }

    if ($LASTEXITCODE -ne 0) {
        throw "npm install failed."
    }
}

function Start-App {
    Set-Location $projectRoot
    Write-Log -Message "Starting Hex Mayhem Assistant..."
    & npm start 2>&1 | ForEach-Object {
        Add-Content -Path $bootstrapLog -Value $_ -Encoding UTF8
        Write-Host $_
    }
}

try {
    Write-Log -Message "================= Bootstrap Start ================="
    Invoke-Step -Name "Check and install Node.js" -Action { Ensure-Node }
    Invoke-Step -Name "Configure npm registry" -Action { Set-NpmRegistry }
    Invoke-Step -Name "Install project dependencies" -Action { Install-AppDependencies }
    Invoke-Step -Name "Start application" -Action { Start-App }
}
catch {
    Write-Log -Message "Bootstrap failed: $($_.Exception.Message)" -Level "ERROR"
    Write-Host "Bootstrap failed: $($_.Exception.Message)" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}
