$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk -and $env:LOCALAPPDATA) {
  $defaultSdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
  if (Test-Path $defaultSdk) { $sdk = $defaultSdk }
}
if (-not $sdk -or -not (Test-Path $sdk)) {
  throw 'Android SDK não encontrado. Instale o Android Studio 2025.2.1 ou superior com o Android SDK (API 36) e configure ANDROID_HOME.'
}
if (-not (Test-Path (Join-Path $sdk 'platforms\android-36'))) {
  throw "Android SDK API 36 não encontrado em $sdk. Instale a plataforma Android 36 pelo SDK Manager do Android Studio."
}

$javaHome = $env:JAVA_HOME
if ($javaHome) {
  $javaExe = Join-Path $javaHome 'bin\java.exe'
  if (-not (Test-Path $javaExe)) { $javaHome = $null }
}
if (-not $javaHome) {
  $studioJbrCandidates = @(
    (Join-Path $env:ProgramFiles 'Android\Android Studio\jbr'),
    (Join-Path $env:LOCALAPPDATA 'Programs\Android Studio\jbr')
  )
  foreach ($candidate in $studioJbrCandidates) {
    if ($candidate -and (Test-Path (Join-Path $candidate 'bin\java.exe'))) { $javaHome = $candidate; break }
  }
}
if (-not $javaHome) {
  throw 'JDK do Android não encontrado. Abra o Android Studio e use o JDK incluído (ou configure JAVA_HOME para um JDK 17+). Java 8 não atende ao Capacitor 8.'
}
$env:JAVA_HOME = $javaHome
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
$env:PATH = (Join-Path $javaHome 'bin') + ';' + (Join-Path $sdk 'platform-tools') + ';' + $env:PATH

if (-not (Test-Path "android")) {
  & "$PSScriptRoot\setup-android.ps1"
} else {
  if (-not (Test-Path "node_modules")) { npm install }
  npx cap sync android
}

Push-Location android
try {
  .\gradlew.bat assembleDebug
  if ($LASTEXITCODE -ne 0) { throw 'Gradle failed; the previous APK was not replaced.' }
} finally {
  Pop-Location
}

$apk = Join-Path $root "android\app\build\outputs\apk\debug\app-debug.apk"
if (-not (Test-Path $apk)) { throw "O Gradle terminou, mas o APK não foi localizado em $apk" }

$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force -Path $dist | Out-Null
$out = Join-Path $dist "Treino24-debug.apk"
Copy-Item $apk $out -Force
Write-Host "APK gerado:" -ForegroundColor Green
Write-Host $out
