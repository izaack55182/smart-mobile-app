import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { ConnectionStatus } from './connection-status';

/** Encabezado común de las pestañas: título a la izquierda; a la derecha, estado de conexión y una acción opcional. */
export function ScreenHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View className="min-h-11 flex-row items-center justify-between gap-3">
      <Text className="shrink text-h4 font-inter-semibold text-foreground" numberOfLines={1}>
        {title}
      </Text>
      <View className="flex-row items-center gap-2">
        <ConnectionStatus />
        {right}
      </View>
    </View>
  );
}
