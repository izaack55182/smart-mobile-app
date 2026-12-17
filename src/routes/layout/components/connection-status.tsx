import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useCatalogSyncState } from '@/features/catalog/sync/sync-state';
import { refreshCatalog } from '@/features/catalog/sync/refresh-catalog';
import { useOnline } from '@/hooks/use-online';
import { cn } from '@/lib/utils';

/**
 * Píldora compacta con el estado de conexión con el servidor (el detalle de la última
 * actualización está en Configuración). Tocarla fuerza una sincronización cuando hay red.
 */
export function ConnectionStatus({ className }: { className?: string }) {
  const online = useOnline();
  const { syncing, offline } = useCatalogSyncState();
  const connected = online && !offline;
  const label = syncing ? 'Sincronizando' : connected ? 'En línea' : 'Sin conexión';

  return (
    <Pressable
      onPress={() => void refreshCatalog()}
      disabled={!connected || syncing}
      accessibilityRole="button"
      accessibilityLabel={`${label}. Toca para sincronizar`}
      hitSlop={6}
      className={cn('h-7 flex-row items-center gap-1.5 rounded-full px-2.5', connected ? 'bg-emerald-50' : 'bg-amber-100', className)}
    >
      {syncing ? <ActivityIndicator size="small" style={{ transform: [{ scale: 0.6 }], margin: -5 }} /> : <View className={cn('size-1.5 rounded-full', connected ? 'bg-emerald-500' : 'bg-amber-500')} />}
      <Text className={cn('text-[12px] font-inter-medium leading-4', connected ? 'text-emerald-700' : 'text-amber-700')} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}
