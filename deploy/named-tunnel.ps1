# Serve echo on a stable hostname through a named Cloudflare Tunnel.
# Needs a domain added to your Cloudflare account and a one-time browser login.
#   .\deploy\named-tunnel.ps1 -Hostname echo.example.com
#   .\deploy\named-tunnel.ps1 -Hostname echo.example.com -Name echo
# Stop with Ctrl+C. Unlike the quick tunnel, the URL stays the same.

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Hostname,

    [string]$Name = 'echo',
    [int]$Port = 8080,
    [string]$Cloudflared
)

$ErrorActionPreference = 'Stop'

if ($Hostname -notmatch '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$') {
    throw "Hostname '$Hostname' does not look like a DNS name, e.g. echo.example.com."
}

if (-not $Cloudflared) {
    $local = Join-Path $PSScriptRoot 'bin\cloudflared.exe'
    $onPath = Get-Command cloudflared -ErrorAction SilentlyContinue
    if (Test-Path $local) { $Cloudflared = $local }
    elseif ($onPath) { $Cloudflared = $onPath.Source }
    else { throw 'cloudflared.exe not found. Run: winget install --id Cloudflare.cloudflared' }
}

if ($env:SSL_CERT_FILE -and -not (Test-Path -LiteralPath $env:SSL_CERT_FILE)) {
    Remove-Item Env:SSL_CERT_FILE
}

$cfHome = Join-Path $env:USERPROFILE '.cloudflared'
$cert = Join-Path $cfHome 'cert.pem'
if (-not (Test-Path $cert)) {
    Write-Host 'One-time login: pick the Cloudflare zone (domain) for this tunnel in the browser.' -ForegroundColor Cyan
    & $Cloudflared tunnel login
    if (-not (Test-Path $cert)) {
        throw 'Login did not finish. Run again, or run: cloudflared tunnel login'
    }
}

$tunnels = @()
$raw = & $Cloudflared tunnel list --output json
if ($raw) { $tunnels = ($raw -join "`n") | ConvertFrom-Json }

$tunnel = $tunnels | Where-Object { $_.name -eq $Name } | Select-Object -First 1
if (-not $tunnel) {
    Write-Host "Creating tunnel '$Name'..." -ForegroundColor Cyan
    & $Cloudflared tunnel create $Name
    if ($LASTEXITCODE -ne 0) { throw "Could not create tunnel '$Name'." }
    $tunnels = ((& $Cloudflared tunnel list --output json) -join "`n") | ConvertFrom-Json
    $tunnel = $tunnels | Where-Object { $_.name -eq $Name } | Select-Object -First 1
    if (-not $tunnel) { throw "Tunnel '$Name' was not found after creating it." }
}

$id = $tunnel.id
$credentials = Join-Path $cfHome "$id.json"
if (-not (Test-Path $credentials)) {
    throw "Missing credentials file: $credentials. Recreate the tunnel or rerun the login."
}

Write-Host "Routing $Hostname to tunnel '$Name' ($id)..." -ForegroundColor Cyan
& $Cloudflared tunnel route dns --overwrite-dns $Name $Hostname
if ($LASTEXITCODE -ne 0) {
    throw "Could not create the DNS record for $Hostname. Is the domain in the same Cloudflare account?"
}

$yamlPath = Join-Path $PSScriptRoot 'tunnel.yml'
$yaml = @"
tunnel: $id
credentials-file: $($credentials -replace '\\', '/')
ingress:
  - hostname: $Hostname
    service: http://localhost:$Port
  - service: http_status:404
"@
[IO.File]::WriteAllText($yamlPath, $yaml, (New-Object Text.UTF8Encoding($false)))
Write-Host "Wrote $yamlPath" -ForegroundColor Green

$listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if (-not $listener) {
    Write-Warning "Nothing is listening on port $Port. Start the API and nginx first: .\deploy\start-nginx.ps1"
}

Write-Host ''
Write-Host "Public URL: https://$Hostname  (stable)" -ForegroundColor Green
Write-Host 'Keep this window open. Ctrl+C stops the tunnel.' -ForegroundColor Green
& $Cloudflared tunnel --config $yamlPath run $Name
