$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

Write-Host "Treino 24 - preparando Android" -ForegroundColor Cyan

$nodeVersion = (& node -p "process.versions.node")
if (-not $nodeVersion) { throw "Node.js não encontrado. Instale Node 22 ou superior." }
$nodeMajor = [int]($nodeVersion.Split('.')[0])
if ($nodeMajor -lt 22) { throw "Node $nodeVersion detectado. Capacitor 8 requer Node 22 ou superior." }

if (-not (Test-Path "node_modules")) {
  Write-Host "Instalando dependências npm..." -ForegroundColor Yellow
  npm install
}

if (-not (Test-Path "android")) {
  Write-Host "Criando projeto Android nativo..." -ForegroundColor Yellow
  npx cap add android
}

Write-Host "Sincronizando arquivos web e plugins..." -ForegroundColor Yellow
npx cap sync android

Write-Host "Projeto Android pronto." -ForegroundColor Green
Write-Host "Para abrir no Android Studio: npm run android"
Write-Host "Para gerar APK: .\\scripts\\build-debug.ps1"
