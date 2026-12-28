#!/usr/bin/env bash
# Se ejecuta DENTRO del contenedor (lo lanza scripts/build-apk.ps1). /src = proyecto (solo lectura), /out = carpeta dist.
set -euo pipefail

mkdir -p /work
# Copia de trabajo en el disco del contenedor (rápida). node_modules y android se conservan entre ejecuciones.
rsync -a --delete --exclude node_modules --exclude android --exclude .git --exclude dist --exclude .expo --exclude credentials /src/ /work/
cd /work

bun install --frozen-lockfile
npx expo prebuild --platform android --clean --no-install

# Firma de release con el keystore de EAS (dentro de la copia; nada se escribe en tu proyecto).
node - <<'NODE'
const fs = require('fs');
const ks = JSON.parse(fs.readFileSync('/src/credentials.json', 'utf8')).android.keystore;
fs.copyFileSync('/src/' + ks.keystorePath, 'android/app/release.keystore');
fs.appendFileSync('android/gradle.properties', `
MYAPP_UPLOAD_STORE_FILE=release.keystore
MYAPP_UPLOAD_KEY_ALIAS=${ks.keyAlias}
MYAPP_UPLOAD_STORE_PASSWORD=${ks.keystorePassword}
MYAPP_UPLOAD_KEY_PASSWORD=${ks.keyPassword}
`);
const p = 'android/app/build.gradle';
let g = fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
g = g.replace('    signingConfigs {', `    signingConfigs {
        release {
            storeFile file(MYAPP_UPLOAD_STORE_FILE)
            storePassword MYAPP_UPLOAD_STORE_PASSWORD
            keyAlias MYAPP_UPLOAD_KEY_ALIAS
            keyPassword MYAPP_UPLOAD_KEY_PASSWORD
        }`);
const old = '// see https://reactnative.dev/docs/signed-apk-android.\n            signingConfig signingConfigs.debug';
if (!g.includes(old)) { console.error('No se encontró el bloque release de build.gradle: revisa la plantilla del SDK.'); process.exit(1); }
g = g.replace(old, '// Firmado con el keystore de EAS.\n            signingConfig signingConfigs.release');
fs.writeFileSync(p, g);
NODE

# Token de Sentry para subir los source maps (está en .env.local). Sin token se compila igual, sin subirlos.
if [ -f /src/.env.local ]; then
  SENTRY_AUTH_TOKEN=$(tr -d '\r' < /src/.env.local | sed -n 's/^SENTRY_AUTH_TOKEN=//p' | tr -d '"')
  export SENTRY_AUTH_TOKEN
fi
if [ -z "${SENTRY_AUTH_TOKEN:-}" ]; then
  export SENTRY_DISABLE_AUTO_UPLOAD=true
  echo "Aviso: sin SENTRY_AUTH_TOKEN en .env.local; no se suben los source maps a Sentry."
fi

cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon

NAME=$(node -p "const e=require('/src/app.json').expo; 'smart-mobile-' + e.version + '-' + e.android.versionCode + '.apk'")
cp app/build/outputs/apk/release/app-release.apk "/out/$NAME"
echo
echo "APK listo: dist/$NAME"
