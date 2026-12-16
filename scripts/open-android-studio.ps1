$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
if (-not (Test-Path "android")) { & "$PSScriptRoot\setup-android.ps1" }
npx cap open android
