import { useState, type ReactNode } from 'react';
import { Pressable, View, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { type Control, type FieldPath, type FieldValues, useController, useFormContext } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Field } from './field';

type TextFieldProps<T extends FieldValues> = {
  name: FieldPath<T>;
  /** Opcional si el campo está dentro de un <FormProvider>. */
  control?: Control<T>;
  label?: string;
  required?: boolean;
  /** Icono a la izquierda del input. */
  icon?: ReactNode;
  orientation?: 'vertical' | 'horizontal';
  className?: string;
  inputClassName?: string;
  inputProps?: Omit<TextInputProps, 'value' | 'onChangeText' | 'onBlur'>;
};

export function TextField<T extends FieldValues>({
  name,
  control,
  label,
  required,
  icon,
  orientation,
  className,
  inputClassName,
  inputProps,
}: TextFieldProps<T>) {
  const form = useFormContext<T>();
  const { field, fieldState } = useController({ name, control: control ?? form.control });
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = !!inputProps?.secureTextEntry;
  const errors = fieldState.error?.message ? [fieldState.error.message] : null;

  return (
    <Field label={label} required={required} disabled={inputProps?.editable === false} errors={errors} orientation={orientation} className={className}>
      <View className="justify-center">
        {icon ? <View className="absolute left-4 z-10">{icon}</View> : null}
        <Input
          {...inputProps}
          invalid={!!fieldState.error}
          secureTextEntry={isPassword && !showPassword}
          value={field.value ?? ''}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          className={cn(icon && 'pl-12', isPassword && 'pr-14', inputClassName)}
        />
        {isPassword ? (
          <Pressable
            className="absolute right-0 h-full justify-center px-5"
            onPress={() => setShowPassword((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            hitSlop={8}
          >
            <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#717171" />
          </Pressable>
        ) : null}
      </View>
    </Field>
  );
}
