import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type Option<T extends string> = { label: string; value: T };

// Selector de una sola opción (p. ej. Ventas | Cambios), a todo el ancho.
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row rounded-full bg-secondary p-1" accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className={cn('h-10 flex-1 items-center justify-center rounded-full border', selected ? 'border-border bg-background' : 'border-transparent bg-transparent')}
          >
            <Text className={cn('text-body-sm', selected ? 'font-inter-semibold text-foreground' : 'font-inter-medium text-muted-foreground')}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
