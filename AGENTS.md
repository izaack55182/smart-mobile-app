This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Estructura de carpetas (espejo de la web `smart-mobile`)

```
src/
├── app/            SOLO rutas (Expo Router), en grupos (app)/ y (auth)/. Cada archivo importa una pantalla de features/* y la exporta. Sin logica.
├── layout/         equivalente a routes/layout de la web: layout-app.tsx (dock inferior), layout-auth.tsx,
│                   components/app-dock.tsx y nav-items.ts (items del dock con su permiso)
├── features/<dominio>/   auth, home, catalog, sales, inventory, returns, reports
│   ├── components/ pantallas y componentes del dominio
│   ├── api.ts      llamadas a la API del dominio (usan lib/api.ts)
│   ├── db.ts / sync.ts / queue.ts   SQLite, sincronizacion, cola offline (si aplica)
│   └── types.ts, schemas.ts, constants.ts
├── components/ui/  componentes base compartidos (Button, Input...) con NativeWind
├── lib/            cliente HTTP, helpers (centavos -> $)
├── config/         env.ts (URL de la API), fonts.ts
├── styles/         global.css (tokens de tema + Tailwind)
└── constants/      permissions.ts y otras constantes globales
```

- Para agregar una pestaña al dock: crear el archivo en `src/app/(app)/`, y sumarla en `layout/nav-items.ts` con su permiso.
- Los nombres de dominio coinciden con la web (`sales`, `inventory`, `product`).
- Lo que usan varias features va a `components/ui` o `lib`; nunca importar de una feature a otra sus componentes internos.
- Imports con alias `@/` (= `src/`).

## Estilos

- NativeWind 4.2.7 (Tailwind 3). Usar `className`; evitar `StyleSheet` salvo casos puntuales.
- Tokens de color en `src/styles/global.css` (variables CSS en canales RGB, mismos valores que la web, con modo oscuro
  por `prefers-color-scheme`). `tailwind.config.js` los expone como `bg-primary`, `text-muted-foreground`, `border-border`, etc.
  Para cambiar la paleta se edita `global.css`. No hardcodear hex en pantallas.
- Radio base 6px (`rounded-lg`) y escala de texto `text-h1..h4`, `text-body-*` (en px) copiadas de la web.
- Fuente Inter vía `@expo-google-fonts/inter`, cargada en `src/app/_layout.tsx` (`src/config/fonts.ts`). En React Native el
  peso NO sale de `font-bold`: usar `font-inter`, `font-inter-medium`, `font-inter-semibold`, `font-inter-bold`.
- Usar `Text` de `@/components/ui/text` (no el de react-native): aplica Inter y color de tema por defecto.
- Dinero siempre en centavos; formatear solo al mostrar.
