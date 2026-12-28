import * as Sentry from '@sentry/react-native';

// Usuario con la sesión abierta, para código fuera de React (p. ej. la cola de ventas sin conexión).
let currentUserId: number | null = null;

export const setCurrentUserId = (id: number | null) => {
  currentUserId = id;
  // Solo el id: sin nombre ni usuario, para distinguir si un error afecta a una persona o a todas.
  Sentry.setUser(id === null ? null : { id: String(id) });
};
export const getCurrentUserId = () => currentUserId;
