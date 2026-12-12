# Start, stop, reload or test the nginx setup for echo.
#   .\deploy\start-nginx.ps1            # start (or reload if already running)
#   .\deploy\start-nginx.ps1 reload
#   .\deploy\start-nginx.ps1 test
#   .\deploy\start-nginx.ps1 stop
#   .\deploy\start-nginx.ps1 status
#   .\deploy\start-nginx.ps1 -NginxHome D:\tools\nginx start

[CmdletBinding()]
param(
    [ValidateSet('start', 'stop', 'reload', 'restart', 'test', 'status')]
    [string]$Action = 'start',

    [string]$NginxHome = 'C:\nginx'
)

$ErrorActionPreference = 'Stop'

$exe = Join-Path $NginxHome 'nginx.exe'
$conf = Join-Path $PSScriptRoot 'nginx.conf'
$dist = Join-Path (Split-Path $PSScriptRoot) 'web\dist'
$url = 'http://localhost:8080'

if (-not (Test-Path $exe)) {
    throw "nginx.exe not found at $exe. Download the Windows build and extract it there, or pass -NginxHome <path>. See deploy/README.md."
}
if (-not (Test-Path $conf)) {
    throw "Missing config: $conf"
}

# nginx wants a trailing slash on the prefix.
$prefix = (Resolve-Path -LiteralPath $NginxHome).Path.TrimEnd('\') + '/'

function Invoke-Nginx([string[]]$Arguments) {
    & $exe '-p' $prefix '-c' $conf @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "nginx exited with code $LASTEXITCODE. Check $(Join-Path $NginxHome 'logs\echo.error.log')."
    }
}

function Get-EchoNginx {
    Get-CimInstance Win32_Process -Filter "Name='nginx.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -and $_.CommandLine.Contains($conf) }
}

switch ($Action) {
    'test' {
        Invoke-Nginx @('-t')
        Write-Host 'Config is valid.' -ForegroundColor Green
    }

    'start' {
        if (-not (Test-Path (Join-Path $dist 'index.html'))) {
            Write-Warning "No build found in $dist. Run: cd web; npm run build"
        }

        if (Get-EchoNginx) {
            Invoke-Nginx @('-s', 'reload')
            Write-Host "nginx was already running; reloaded. $url" -ForegroundColor Green
            break
        }

        $busy = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
        if ($busy) {
            throw "Port 8080 is already in use by PID $($busy[0].OwningProcess). Stop it or edit listen in deploy/nginx.conf."
        }

        # Validate before backgrounding so a typo fails loudly here.
        Invoke-Nginx @('-t')
        Start-Process -FilePath $exe `
            -ArgumentList "-p `"$prefix`" -c `"$conf`"" `
            -WorkingDirectory $NginxHome `
            -WindowStyle Hidden

        Start-Sleep -Milliseconds 800
        if (-not (Get-EchoNginx)) {
            throw "nginx did not stay up. Check $(Join-Path $NginxHome 'logs\echo.error.log')."
        }
        Write-Host "echo is up at $url (API proxied from http://127.0.0.1:8000)" -ForegroundColor Green
    }

    'stop' {
        if (-not (Get-EchoNginx)) {
            Write-Host 'nginx is not running.' -ForegroundColor Yellow
            break
        }
        Invoke-Nginx @('-s', 'quit')
        Write-Host 'nginx stopped.' -ForegroundColor Green
    }

    'reload' {
        if (-not (Get-EchoNginx)) {
            throw 'nginx is not running; use start.'
        }
        Invoke-Nginx @('-t')
        Invoke-Nginx @('-s', 'reload')
        Write-Host 'nginx reloaded.' -ForegroundColor Green
    }

    'restart' {
        & $PSCommandPath -Action stop -NginxHome $NginxHome
        & $PSCommandPath -Action start -NginxHome $NginxHome
    }

    'status' {
        $procs = @(Get-EchoNginx)
        if (-not $procs) {
            Write-Host 'nginx: not running' -ForegroundColor Yellow
            break
        }
        $listener = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
        $state = if ($listener) { "listening on 8080" } else { 'running, port 8080 not bound yet' }
        Write-Host "nginx: $($procs.Count) process(es), $state" -ForegroundColor Green
        Write-Host "url:   $url"
    }
}
