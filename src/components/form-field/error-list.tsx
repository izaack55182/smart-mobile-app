import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/text';

// Animación con la API `Animated` del núcleo de RN (no requiere módulos nativos extra, funciona en Expo Go).
export function ErrorList({ errors }: { errors?: (string | undefined)[] | null }) {
  const list = errors?.filter(Boolean) as string[] | undefined;
  const [progress] = useState(() => new Animated.Value(0));
  const hasErrors = !!list?.length;

  useEffect(() => {
    if (!hasErrors) return progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration: 150, useNativeDriver: true }).start();
  }, [hasErrors, progress]);

  if (!list?.length) return null;
  return (
    <Animated.View
      accessibilityRole="alert"
      className="mt-1 gap-1.5"
      style={{ opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-5, 0] }) }] }}
    >
      {list.map((error, i) => (
        <View
          key={i}
          className="flex-row items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 px-3 py-2"
        >
          <Ionicons name="alert-circle-outline" size={16} color="#f20024" />
          <Text className="flex-1 text-body-xs font-inter-medium text-destructive">{error}</Text>
        </View>
      ))}
    </Animated.View>
  );
}
