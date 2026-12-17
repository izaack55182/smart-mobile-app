import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/text';

const COLORS = ['#255c4b', '#2563eb', '#7c3aed', '#d97706', '#db2777', '#0891b2', '#65a30d'];

/** Iniciales de un nombre ("Juan Pérez" -> "JP"). */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

/** Color estable para una misma persona: depende de `seed` (id o nombre), no de la posición en la lista. */
export function avatarColor(seed: string | number): string {
  const n = typeof seed === 'number' ? seed : [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return COLORS[Math.abs(n) % COLORS.length];
}

type AvatarProps = {
  /** Nombre del que se sacan las iniciales. */
  name?: string | null;
  /** Define el color; con el mismo `seed` siempre sale el mismo. Por defecto, el nombre. */
  seed?: string | number;
  size?: number;
  /** Icono en lugar de iniciales (p. ej. "todos"). Usa el color de marca. */
  icon?: keyof typeof Ionicons.glyphMap;
};

/** Círculo con las iniciales de una persona sobre un fondo suave de su color. */
export function Avatar({ name, seed, size = 40, icon }: AvatarProps) {
  const color = icon ? COLORS[0] : avatarColor(seed ?? name ?? '?');
  return (
    <View className="items-center justify-center rounded-full" style={{ width: size, height: size, backgroundColor: `${color}1f` }}>
      {icon ? (
        <Ionicons name={icon} size={size * 0.5} color={color} />
      ) : (
        <Text className="font-inter-bold" style={{ color, fontSize: size * 0.38, lineHeight: size * 0.5 }}>
          {initials(name ?? '')}
        </Text>
      )}
    </View>
  );
}
