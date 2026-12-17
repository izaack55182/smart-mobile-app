import { useNetworkState } from 'expo-network';

/** true cuando hay red con internet; undefined/true mientras se desconoce, para no mostrar falsos avisos. */
export function useOnline(): boolean {
  const s = useNetworkState();
  return s.isConnected !== false && s.isInternetReachable !== false;
}
