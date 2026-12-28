import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

type Updates = typeof import('expo-in-app-updates');

/** El módulo nativo no existe en Expo Go ni en web: se carga con cuidado para no romper la pantalla. */
function loadUpdates(): Updates | null {
  if (Platform.OS !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-in-app-updates') as Updates;
  } catch {
    return null;
  }
}

/**
 * ¿Hay una versión nueva en Google Play? Solo funciona con la app instalada desde Play (también en pruebas
 * internas); con un APK instalado a mano Play no la reconoce y siempre dice que no hay actualización.
 */
async function fetchAvailable(): Promise<boolean> {
  const updates = loadUpdates();
  if (!updates) return false;
  try {
    return !!(await updates.checkForUpdate()).updateAvailable;
  } catch {
    return false;
  }
}

export function useAppUpdate() {
  const [available, setAvailable] = useState(false);

  /** Consulta a Play ahora mismo (botón) y devuelve el resultado. */
  const check = useCallback(async () => {
    const value = await fetchAvailable();
    setAvailable(value);
    return value;
  }, []);

  // Al abrir la pantalla y cada vez que la app vuelve a primer plano (p. ej. tras abrir Play).
  useEffect(() => {
    void fetchAvailable().then(setAvailable);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void fetchAvailable().then(setAvailable);
    });
    return () => sub.remove();
  }, []);

  /** Inicia la actualización dentro de la app; false si Play no pudo iniciarla. */
  const start = useCallback(async () => {
    const updates = loadUpdates();
    if (!updates) return false;
    try {
      return await updates.startUpdate();
    } catch {
      return false;
    }
  }, []);

  return { available, check, start };
}
