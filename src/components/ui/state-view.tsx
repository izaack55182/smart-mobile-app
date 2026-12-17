import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ApiError } from '@/lib/api';

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <View className="items-center gap-2 px-6 py-16">
      <Ionicons name="file-tray-outline" size={40} color="#9ca3af" />
      <Text className="text-body-lg font-inter-semibold text-foreground">{title}</Text>
      {description ? <Text className="text-center text-body-sm text-muted-foreground">{description}</Text> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const offline = error instanceof ApiError && error.code === 'network_error';
  const message = error instanceof ApiError ? error.message : 'Ocurrió un error inesperado.';
  return (
    <View className="items-center gap-3 px-6 py-16">
      <Ionicons name={offline ? 'cloud-offline-outline' : 'alert-circle-outline'} size={40} color="#9ca3af" />
      <Text className="text-center text-body-md text-foreground">{message}</Text>
      {onRetry ? <Button label="Reintentar" variant="outline" onPress={onRetry} className="px-8" /> : null}
    </View>
  );
}
