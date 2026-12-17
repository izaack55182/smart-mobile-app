import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
};

export function Chip({ label, selected, onPress, icon }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      className={cn(
        'h-9 flex-row items-center gap-1.5 rounded-full border px-3.5 active:opacity-80',
        selected ? 'border-primary bg-primary' : 'border-border bg-background'
      )}
    >
      {icon ? <Ionicons name={icon} size={15} color={selected ? '#fff' : '#717171'} /> : null}
      <Text className={cn('text-body-sm font-inter-medium', selected ? 'text-primary-foreground' : 'text-foreground')}>{label}</Text>
    </Pressable>
  );
}
