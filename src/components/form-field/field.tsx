import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { ErrorList } from './error-list';

export type FieldProps = {
  label?: string;
  required?: boolean;
  disabled?: boolean;
  errors?: (string | undefined)[] | null;
  orientation?: 'vertical' | 'horizontal';
  className?: string;
  children: ReactNode;
};

// Estructura común de todos los campos: etiqueta + control + lista de errores.
export function Field({ label, required, disabled, errors, orientation = 'vertical', className, children }: FieldProps) {
  const horizontal = orientation === 'horizontal';
  return (
    <View className={cn('gap-1.5', className)}>
      <View className={cn(horizontal ? 'min-h-11 flex-row items-center justify-between gap-3' : 'gap-1.5')}>
        {label ? (
          <Label disabled={disabled} className="text-body-sm font-inter-medium text-foreground">
            {label}
            {required ? ' *' : ''}
          </Label>
        ) : null}
        {children}
      </View>
      <ErrorList errors={errors} />
    </View>
  );
}
