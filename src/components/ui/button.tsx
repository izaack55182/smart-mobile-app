import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View, type PressableProps } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: 'primary' | 'outline' | 'destructive';
  /** Reemplaza la etiqueta por un spinner. */
  loading?: boolean;
  /** Contenido a la derecha de la etiqueta (p. ej. un spinner o un icono). */
  trailing?: ReactNode;
  className?: string;
};

export function Button({ label, variant = 'primary', loading, trailing, disabled, className, ...rest }: ButtonProps) {
  const isPrimary = variant !== 'outline';
  const inactive = disabled || loading;
  return (
    <Pressable
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      className={cn(
        'h-14 items-center justify-center rounded-full px-5 active:opacity-80',
        variant === 'destructive' ? 'bg-destructive' : isPrimary ? 'bg-primary' : 'border border-primary',
        inactive && 'opacity-60',
        className
      )}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? '#fff' : '#111'} />
      ) : (
        <View className="flex-row items-center gap-2">
          <Text className={cn('text-base font-inter-semibold', variant === 'destructive' ? 'text-destructive-foreground' : isPrimary ? 'text-primary-foreground' : 'text-primary')}>{label}</Text>
          {trailing}
        </View>
      )}
    </Pressable>
  );
}
