# Treino 24 — Capacitor / Android

Projeto da Fase 8 do app de treino de 24 semanas.

## O que já está pronto

- App web separado em `www/index.html`, `www/css/app.css` e `www/js/app.js`.
- Persistência local com IndexedDB, sem backend.
- Backup versionado, checksum SHA-256, snapshots locais e restauração.
- Configuração Capacitor com app ID `com.jal.treino24`.
- Plugin `@capacitor/app` para o botão Voltar do Android.
- Scripts PowerShell para preparar Android, abrir Android Studio e gerar APK de debug.

## Requisitos

- Windows 10/11.
- Node.js 22 ou superior.
- Android Studio 2025.2.1 ou superior para Capacitor 8.
- Android SDK instalado pelo Android Studio. API 36 é a versão estável indicada na documentação atual do Capacitor 8.
- O Android Studio inclui o JDK necessário; Java 8 não compila este projeto.

## Primeira preparação

Abra o PowerShell na pasta `treino24-android` e execute:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\setup-android.ps1
```

Esse comando:

1. instala `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` e `@capacitor/app`;
2. cria a pasta Android nativa com `npx cap add android`;
3. sincroniza o conteúdo de `www/` e os plugins.

## Gerar APK instalável

```powershell
.\scripts\build-debug.ps1
```

Ao concluir, o APK ficará em:

```text
dist\Treino24-debug.apk
```

Esse APK é adequado para instalar manualmente no seu celular para testes.

## Abrir no Android Studio

```powershell
.\scripts\open-android-studio.ps1
```

Ou:

```powershell
npm run android
```

## Instalar por USB via ADB

Com a depuração USB habilitada e o celular conectado:

```powershell
.\scripts\install-device.ps1
```

## Atualizar o app depois de alterar HTML/CSS/JS

Faça as alterações dentro de `www/` e rode:

```powershell
npx cap sync android
```

Depois gere o APK novamente.

## Banco local

O IndexedDB fica armazenado dentro da área privada do aplicativo Android. Fechar ou reiniciar o app não apaga os dados. A desinstalação do APK normalmente remove os dados locais, por isso o app mantém exportação de backup em JSON.

## APK de debug x versão de publicação

O script atual gera um APK de debug para uso pessoal/teste. Para publicar na Google Play, gere um Android App Bundle (AAB) assinado no Android Studio em **Build > Generate Signed App Bundle / APK** e guarde a chave de assinatura com segurança.

## Estrutura

```text
treino24-android/
├─ www/
│  ├─ index.html
│  ├─ css/app.css
│  ├─ js/app.js
│  ├─ assets/icon.svg
│  └─ manifest.webmanifest
├─ scripts/
│  ├─ setup-android.ps1
│  ├─ build-debug.ps1
│  ├─ open-android-studio.ps1
│  └─ install-device.ps1
├─ capacitor.config.json
├─ package.json
└─ dist/
```

## Observação sobre a pasta `android/`

Ela é gerada pelo Capacitor na primeira execução de `setup-android.ps1`. Isso evita versionar arquivos nativos gerados e garante que sejam criados pela mesma versão do Capacitor definida no `package.json`.
