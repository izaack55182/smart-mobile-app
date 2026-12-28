import * as Sentry from '@sentry/react-native';
import { isRunningInExpoGo } from 'expo';
import * as Updates from 'expo-updates';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

/** Se llama una sola vez, al cargar el layout raíz. Sin DSN no hace nada. */
export function initSentry() {
  if (!DSN) return;
  Sentry.init({
    dsn: DSN,
    environment: __DEV__ ? 'development' : 'production',
    // Sin datos personales: la app maneja ventas y clientes.
    sendDefaultPii: false,
    tracesSampleRate: __DEV__ ? 1 : 0.2,
    integrations: [
      Sentry.expoRouterIntegration({ enableTimeToInitialDisplay: !isRunningInExpoGo() }),
    ],
    enableNativeFramesTracking: !isRunningInExpoGo(),
  });
  // Qué paquete de JavaScript corre: el que trae el AAB (embedded) o un update por aire. Así un error se ubica en su versión.
  Sentry.setTag('update.id', Updates.updateId ?? 'embedded');
  Sentry.setTag('update.channel', Updates.channel ?? 'none');
  Sentry.setTag('update.runtime', Updates.runtimeVersion ?? 'none');
}

export { Sentry };

/** `/sales/123/return` -> `/sales/:id/return`, para que el mismo fallo en distintos registros sea una sola incidencia. */
const groupPath = (path: string) => path.split('?')[0].replace(/\/\d+/g, '/:id');

/**
 * Reporta un fallo del servidor (5xx o respuesta que no es de la API). No se envían cuerpos, tokens ni textos
 * de la petición: solo método, ruta sin ids, estado y código de error.
 */
export function reportServerError(error: Error, ctx: { method: string; path: string; status: number; code: string }) {
  const path = groupPath(ctx.path);
  Sentry.withScope((scope) => {
    scope.setTag('api.status', String(ctx.status));
    scope.setTag('api.code', ctx.code);
    scope.setTag('api.path', path);
    scope.setFingerprint(['api-error', ctx.method, path, String(ctx.status)]);
    scope.setContext('api', { method: ctx.method, path, status: ctx.status, code: ctx.code });
    Sentry.captureException(error);
  });
}

/** Deja rastro de un mensaje de error mostrado al usuario; si trae un fallo inesperado, lo reporta. */
export function reportFeedbackError(title: string, cause?: unknown) {
  Sentry.addBreadcrumb({ category: 'feedback', level: 'error', message: title });
  if (cause === undefined) return;
  Sentry.withScope((scope) => {
    scope.setTag('feedback.title', title);
    Sentry.captureException(cause instanceof Error ? cause : new Error(String(cause)));
  });
}
