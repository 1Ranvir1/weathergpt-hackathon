$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:PUBLIC_MODE = '1'
$env:PUBLIC_AI_DAILY_LIMIT = '100'
$env:PORT = '8001'
Write-Host 'Public demo backend: http://127.0.0.1:8001'
Write-Host 'In another terminal run: cloudflared tunnel --url http://127.0.0.1:8001'
& (Join-Path $PSScriptRoot 'start.ps1')
