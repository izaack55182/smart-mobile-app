import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'purple';

const TONES: Record<BadgeTone, { box: string; text: string; icon: string }> = {
  neutral: { box: 'bg-secondary', text: 'text-muted-foreground', icon: '#717171' },
  success: { box: 'bg-emerald-100', text: 'text-emerald-700', icon: '#047857' },
  warning: { box: 'bg-amber-100', text: 'text-amber-700', icon: '#b45309' },
  danger: { box: 'bg-red-100', text: 'text-red-700', icon: '#b91c1c' },
  info: { box: 'bg-blue-100', text: 'text-blue-700', icon: '#1d4ed8' },
  purple: { box: 'bg-violet-100', text: 'text-violet-700', icon: '#6d28d9' },
};

/** Etiqueta de color para identificar un estado o dato de un vistazo (cada una separada del texto que la rodea). */
export function Badge({ label, tone = 'neutral', icon, className }: { label: string; tone?: BadgeTone; icon?: keyof typeof Ionicons.glyphMap; className?: string }) {
  const t = TONES[tone];
  return (
    <View className={cn('flex-row items-center gap-1 self-start rounded-full px-2.5 py-1', t.box, className)}>
      {icon ? <Ionicons name={icon} size={12} color={t.icon} /> : null}
      <Text className={cn('text-body-xs font-inter-semibold', t.text)} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
