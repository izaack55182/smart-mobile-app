import { Image, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cn } from '@/lib/utils';

export function ProductImage({ uri, size = 56, className }: { uri?: string | null; size?: number; className?: string }) {
  return (
    <View
      className={cn('items-center justify-center overflow-hidden rounded-xl border border-border bg-secondary', className)}
      style={{ width: size, height: size }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="cover" />
      ) : (
        <Ionicons name="image-outline" size={size * 0.4} color="#9ca3af" />
      )}
    </View>
  );
}
