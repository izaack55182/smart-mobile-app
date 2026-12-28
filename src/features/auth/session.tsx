import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { setCurrentUserId } from '@/lib/current-user';
import { queryClient } from '@/lib/query-client';
import { type ApiUser, api, ApiError, setForbiddenHandler, setToken, setUnauthorizedHandler } from '@/lib/api';

const TOKEN_KEY = 'auth_token';
// Copia de usuario y permisos para poder abrir la app sin red (se refresca con cada GET /me).
const PROFILE_KEY = 'auth_profile';

const saveProfile = (p: MeResponse) => SecureStore.setItemAsync(PROFILE_KEY, JSON.stringify(p)).catch(() => {});
const loadProfile = async (): Promise<MeResponse | null> => {
  try {
    const raw = await SecureStore.getItemAsync(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as MeResponse) : null;
  } catch {
    return null;
  }
};

type LoginResponse = { token: string; expiresAt: string; user: ApiUser; permissions: string[] };
type MeResponse = { user: ApiUser; permissions: string[] };

type Session = {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: ApiUser | null;
  permissions: string[];
  can: (permission: string) => boolean;
  signIn: (username: string, password: string, deviceName?: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Vuelve a pedir usuario y permisos (GET /me). Devuelve false si no hubo respuesta (sin red). */
  refreshProfile: () => Promise<boolean>;
};

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Session['status']>('loading');
  const [user, setUserState] = useState<ApiUser | null>(null);
  // Se actualiza en el momento (no en un efecto): la cola de ventas lo lee en cuanto se monta la app.
  const setUser = useCallback((u: ApiUser | null) => {
    setCurrentUserId(u?.id ?? null);
    setUserState(u);
  }, []);
  const [permissions, setPermissions] = useState<string[]>([]);
  const permissionsRef = useRef<string[]>([]);

  const clear = useCallback(async () => {
    setToken(null);
    setUser(null);
    permissionsRef.current = [];
    setPermissions([]);
    setStatus('signedOut');
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
    await SecureStore.deleteItemAsync(PROFILE_KEY).catch(() => {});
  }, [setUser]);

  useEffect(() => {
    setUnauthorizedHandler(() => void clear());
    return () => setUnauthorizedHandler(null);
  }, [clear]);

  // Refresca usuario y permisos vigentes (los pudieron cambiar en el servidor). Sin red no hace nada.
  const refreshProfile = useCallback(async () => {
    try {
      const me = await api<MeResponse>('/me');
      setUser(me.user);
      // Si cambiaron los permisos, lo que ya está en caché (ventas, reportes, caja) se pidió con otros permisos: se borra
      // y se vuelve a pedir. Invalidar no basta: si el servidor responde 403, los datos anteriores seguirían en pantalla.
      const before = permissionsRef.current;
      const changed = before.length !== me.permissions.length || me.permissions.some((p) => !before.includes(p));
      permissionsRef.current = me.permissions;
      setPermissions(me.permissions);
      if (changed) void queryClient.resetQueries();
      void saveProfile(me);
      return true;
    } catch {
      /* sin red o sesión inválida: lo maneja el cliente HTTP */
      return false;
    }
  }, [setUser]);

  useEffect(() => {
    if (status !== 'signedIn') return;
    // Al volver a primer plano y tras un 403 (permiso revocado) se actualizan los botones visibles.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refreshProfile();
    });
    setForbiddenHandler(() => void refreshProfile());
    return () => {
      sub.remove();
      setForbiddenHandler(null);
    };
  }, [status, refreshProfile]);

  // Al abrir: restaurar el token y refrescar permisos vigentes con GET /me.
  useEffect(() => {
    (async () => {
      const saved = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
      if (!saved) return setStatus('signedOut');
      setToken(saved);
      try {
        const me = await api<MeResponse>('/me');
        setUser(me.user);
        permissionsRef.current = me.permissions;
        setPermissions(me.permissions);
        setStatus('signedIn');
        void saveProfile(me);
      } catch (e) {
        // Sin red: no se cierra la sesión; se entra con el token y los permisos guardados la última vez.
        if (e instanceof ApiError && e.code === 'network_error') {
          const cached = await loadProfile();
          if (cached) {
            setUser(cached.user);
            permissionsRef.current = cached.permissions;
            setPermissions(cached.permissions);
          }
          setStatus('signedIn');
        } else if (!(e instanceof ApiError && e.code === 'unauthorized')) {
          await clear();
        }
      }
    })();
  }, [clear, setUser]);

  const signIn: Session['signIn'] = async (username, password, deviceName) => {
    const res = await api<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { username, password, deviceName },
    });
    await SecureStore.setItemAsync(TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
    permissionsRef.current = res.permissions;
    setPermissions(res.permissions);
    setStatus('signedIn');
    void saveProfile({ user: res.user, permissions: res.permissions });
  };

  const signOut = async () => {
    // Revocar en el servidor es mejor-esfuerzo: siempre se cierra la sesion local.
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    await clear();
  };

  return (
    <Ctx.Provider
      value={{
        status,
        user,
        permissions,
        can: (p) => permissions.includes(p),
        signIn,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useSession = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession fuera de SessionProvider');
  return v;
};
