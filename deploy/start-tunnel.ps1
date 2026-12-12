# Expose echo to the internet from this laptop through a Cloudflare quick tunnel.
# Stop with Ctrl+C. The public URL is printed below and changes on every run.
#   .\deploy\start-tunnel.ps1

[CmdletBinding()]
param(
    [int]$Port = 8080,
    [string]$Cloudflared
)

$ErrorActionPreference = 'Stop'

if (-not $Cloudflared) {
    $local = Join-Path $PSScriptRoot 'bin\cloudflared.exe'
    $onPath = Get-Command cloudflared -ErrorAction SilentlyContinue
    if (Test-Path $local) {
        $Cloudflared = $local
    }
    elseif ($onPath) {
        $Cloudflared = $onPath.Source
    }
    else {
        throw 'cloudflared.exe not found. Run: winget install --id Cloudflare.cloudflared, or put cloudflared.exe in deploy\bin\.'
    }
}

$listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if (-not $listener) {
    Write-Warning "Nothing is listening on port $Port. Start the API and nginx first: .\deploy\start-nginx.ps1"
}

# Conda on Windows sometimes points SSL_CERT_FILE at a missing pem, which makes
# cloudflared fail with "certificate signed by unknown authority".
if ($env:SSL_CERT_FILE -and -not (Test-Path -LiteralPath $env:SSL_CERT_FILE)) {
    Write-Host "Ignoring stale SSL_CERT_FILE: $env:SSL_CERT_FILE" -ForegroundColor Yellow
    Remove-Item Env:SSL_CERT_FILE
}

Write-Host "Tunnelling https://<random>.trycloudflare.com -> http://localhost:$Port" -ForegroundColor Cyan
Write-Host 'Keep this window open. Press Ctrl+C to close the public URL.' -ForegroundColor Cyan
Write-Host ''

& $Cloudflared tunnel --url "http://localhost:$Port" --no-autoupdate
