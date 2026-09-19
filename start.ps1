$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$weatherPython = Get-Command python -ErrorAction SilentlyContinue
if ($weatherPython) { & $weatherPython.Source app.py; exit $LASTEXITCODE }
$weatherLauncher = Get-Command py -ErrorAction SilentlyContinue
if ($weatherLauncher) { & $weatherLauncher.Source -3 app.py; exit $LASTEXITCODE }
$weatherBundled = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
if (Test-Path -LiteralPath $weatherBundled) { & $weatherBundled app.py; exit $LASTEXITCODE }
throw 'Python 3.10+ was not found. Install Python, reopen the terminal, and run python app.py.'
