# Set or change the password nginx asks for before serving echo.
#   .\deploy\set-password.ps1                 # prompts for a password
#   .\deploy\set-password.ps1 -User echo      # different username
# Reloads nginx when it is running.

[CmdletBinding()]
param(
    [string]$User = 'echo',
    [string]$Password,
    [string]$NginxHome = 'C:\nginx'
)

$ErrorActionPreference = 'Stop'

if (-not $User -or $User -match '[:\\s]') {
    throw 'Username must be non-empty and cannot contain ":", whitespace or backslashes.'
}

if (-not $Password) {
    $secure = Read-Host "Password for '$User'" -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try {
        $Password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    }
}

if ($Password.Length -lt 8) {
    throw 'Use at least 8 characters.'
}

# nginx accepts apr1, {SHA} and crypt hashes. apr1 comes from OpenSSL, which
# ships with Git for Windows and the echo-env conda environment.
$openssl = Get-Command openssl -ErrorAction SilentlyContinue
if ($openssl) {
    $hash = (& $openssl.Source passwd -apr1 $Password | Select-Object -First 1)
}
else {
    Write-Warning 'openssl not found; falling back to a {SHA} hash. Install Git for Windows for apr1.'
    $sha1 = [Security.Cryptography.SHA1]::Create()
    try {
        $digest = $sha1.ComputeHash([Text.Encoding]::UTF8.GetBytes($Password))
    }
    finally {
        $sha1.Dispose()
    }
    $hash = '{SHA}' + [Convert]::ToBase64String($digest)
}

if (-not $hash) {
    throw 'Could not hash the password.'
}

$file = Join-Path $PSScriptRoot '.htpasswd'
Set-Content -LiteralPath $file -Value "${User}:$hash" -Encoding ascii
Write-Host "Wrote $file for user '$User'." -ForegroundColor Green

$nginx = Join-Path $NginxHome 'nginx.exe'
if ((Get-Process nginx -ErrorAction SilentlyContinue) -and (Test-Path $nginx)) {
    & (Join-Path $PSScriptRoot 'start-nginx.ps1') -Action reload -NginxHome $NginxHome
}
else {
    Write-Host 'nginx is not running; the password applies on the next start.'
}
