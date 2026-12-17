$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$apk = Join-Path $root "dist\Treino24-debug.apk"
if (-not (Test-Path $apk)) { & "$PSScriptRoot\build-debug.ps1" }
& adb install -r $apk
