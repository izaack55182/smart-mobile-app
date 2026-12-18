<#
  Compila el APK de release en esta computadora, dentro de un contenedor Docker (sin servidores de Expo).

  Por qué Docker: en Windows el build C++ de las librerías nativas supera el límite de 260 caracteres de las rutas
  (el ninja de Android SDK no soporta rutas largas). En Linux no existe ese límite.

  Requisitos: Docker Desktop abierto (contenedores Linux) y `credentials.json` + `credentials/android/keystore.jks`
  (se bajan con `npx eas-cli credentials -p android` -> credentials.json -> Download). Están en .gitignore.

  Uso:    powershell -ExecutionPolicy Bypass -File scripts/build-apk.ps1
  Salida: dist/smart-mobile-<versión>-<código>.apk
  Antes de cada APK nuevo sube `expo.android.versionCode` en app.json, o Android no lo instalará como actualización.
  Se compila solo para arm64-v8a (casi todos los teléfonos actuales).
  El primer build descarga mucho (imagen, SDK y dependencias); los siguientes reutilizan los volúmenes sm-work y sm-gradle.
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not (Test-Path credentials.json)) { throw 'Falta credentials.json (npx eas-cli credentials -p android).' }
docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker no responde: abre Docker Desktop y espera a que diga "Engine running".' }

docker build -t smart-mobile-apk docker
if ($LASTEXITCODE -ne 0) { throw 'Falló docker build.' }

New-Item -ItemType Directory -Force dist | Out-Null
docker run --rm `
  -v "${root}:/src:ro" `
  -v "${root}\dist:/out" `
  -v sm-work:/work `
  -v sm-gradle:/root/.gradle `
  smart-mobile-apk `
  bash -c "tr -d '\r' < /src/docker/build-apk.sh > /tmp/build.sh && bash /tmp/build.sh"
if ($LASTEXITCODE -ne 0) { throw 'Falló la compilación en el contenedor.' }
