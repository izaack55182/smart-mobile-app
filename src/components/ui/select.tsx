import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Drawer } from '@/components/ui/drawer';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export type SelectOption<T extends string | number> = {
  value: T;
  label: string;
  hint?: string;
  /** Elemento a la izquierda (p. ej. un Avatar). En el control se muestra el de la opción elegida. */
  leading?: (size: number) => ReactNode;
};

type SelectProps<T extends string | number> = {
  value: T | undefined;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  /** Texto del control cuando no hay valor elegido. */
  placeholder?: string;
  /** Título del drawer con las opciones. */
  title?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  className?: string;
};

/** Contenedor del control (mismo aspecto que `Input`) que abre `onPress`. Lo comparten Select y el selector de fecha. */
export function SelectTrigger({ label, icon, leading, onPress, disabled, className, placeholder }: { label?: string; icon?: keyof typeof Ionicons.glyphMap; leading?: ReactNode; onPress: () => void; disabled?: boolean; className?: string; placeholder?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      className={cn('h-12 flex-row items-center gap-2 rounded-full border border-input bg-secondary px-4 active:opacity-80', disabled && 'opacity-50', className)}
    >
      {leading ?? (icon ? <Ionicons name={icon} size={16} color="#717171" /> : null)}
      <Text className={cn('flex-1 text-body-md', placeholder ? 'text-muted-foreground' : 'text-foreground')} numberOfLines={1}>
        {label}
      </Text>
      <Ionicons name="chevron-down" size={16} color="#717171" />
    </Pressable>
  );
}

// Selector de una opción: control compacto que abre un drawer con la lista (en lugar de una fila de chips).
export function Select<T extends string | number>({ value, options, onChange, placeholder = 'Seleccionar', title, icon, disabled, className }: SelectProps<T>): ReactNode {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <SelectTrigger label={current?.label ?? placeholder} placeholder={!current} icon={icon} leading={current?.leading?.(24)} disabled={disabled} className={className} onPress={() => setOpen(true)} />
      <Drawer open={open} onClose={() => setOpen(false)}>
        <View className="gap-3 pb-2">
          {title ? <Text className="text-center text-h4 font-inter-bold text-foreground">{title}</Text> : null}
          <ScrollView className="max-h-96" keyboardShouldPersistTaps="handled">
            {options.map((o) => {
              const selected = o.value === value;
              return (
                <Pressable
                  key={String(o.value)}
                  onPress={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className="min-h-12 flex-row items-center gap-3 border-b border-border py-3 active:opacity-70"
                >
                  {o.leading ? o.leading(40) : null}
                  <View className="flex-1">
                    <Text className={cn('text-body-md text-foreground', selected && 'font-inter-semibold')}>{o.label}</Text>
                    {o.hint ? <Text className="text-body-xs text-muted-foreground">{o.hint}</Text> : null}
                  </View>
                  {selected ? <Ionicons name="checkmark" size={20} color="#255c4b" /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Drawer>
    </>
  );
}
