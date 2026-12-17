import { type Control, type FieldPath, type FieldValues, useController, useFormContext } from 'react-hook-form';
import { Switch } from '@/components/ui/switch';
import { Field } from './field';

type SwitchFieldProps<T extends FieldValues> = {
  name: FieldPath<T>;
  control?: Control<T>;
  label?: string;
  disabled?: boolean;
  className?: string;
};

// El valor del formulario es boolean. Etiqueta a la izquierda, interruptor a la derecha.
export function SwitchField<T extends FieldValues>({ name, control, label, disabled, className }: SwitchFieldProps<T>) {
  const form = useFormContext<T>();
  const { field, fieldState } = useController({ name, control: control ?? form.control });
  const errors = fieldState.error?.message ? [fieldState.error.message] : null;

  return (
    <Field label={label} disabled={disabled} errors={errors} orientation="horizontal" className={className}>
      <Switch
        checked={!!field.value}
        onCheckedChange={field.onChange}
        disabled={disabled}
        aria-invalid={!!fieldState.error}
        accessibilityLabel={label}
      />
    </Field>
  );
}
