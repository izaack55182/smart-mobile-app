import * as SecureStore from 'expo-secure-store';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { type ApiUser, api, ApiError, setToken, setUnauthorizedHandler } from '@/lib/api';

const TOKEN_KEY = 'auth_token';

type LoginResponse = { token: string; expiresAt: string; user: ApiUser; permissions: string[] };
type MeResponse = { user: ApiUser; permissions: string[] };

type Session = {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: ApiUser | null;
  permissions: string[];
  can: (permission: string) => boolean;
  signIn: (username: string, password: string, deviceName?: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Session['status']>('loading');
  const [user, setUser] = useState<ApiUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);

  const clear = useCallback(async () => {
    setToken(null);
    setUser(null);
    setPermissions([]);
    setStatus('signedOut');
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => void clear());
    return () => setUnauthorizedHandler(null);
  }, [clear]);

  // Al abrir: restaurar el token y refrescar permisos vigentes con GET /me.
  useEffect(() => {
    (async () => {
      const saved = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
      if (!saved) return setStatus('signedOut');
      setToken(saved);
      try {
        const me = await api<MeResponse>('/me');
        setUser(me.user);
        setPermissions(me.permissions);
        setStatus('signedIn');
      } catch (e) {
        // Sin red: no cerrar sesion, se entra con el token guardado (permisos desconocidos hasta reconectar).
        if (e instanceof ApiError && e.code === 'network_error') {
          setStatus('signedIn');
        } else if (!(e instanceof ApiError && e.code === 'unauthorized')) {
          await clear();
        }
      }
    })();
  }, [clear]);

  const signIn: Session['signIn'] = async (username, password, deviceName) => {
    const res = await api<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { username, password, deviceName },
    });
    await SecureStore.setItemAsync(TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
    setPermissions(res.permissions);
    setStatus('signedIn');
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
