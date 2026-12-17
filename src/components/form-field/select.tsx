import { type Control, type FieldPath, type FieldValues, useController, useFormContext } from 'react-hook-form';
import { Select, type SelectOption } from '@/components/ui/select';
import { Field } from './field';

type SelectFieldProps<T extends FieldValues, V extends string | number> = {
  name: FieldPath<T>;
  /** Opcional si el campo está dentro de un <FormProvider>. */
  control?: Control<T>;
  label?: string;
  required?: boolean;
  options: SelectOption<V>[];
  placeholder?: string;
  title?: string;
  className?: string;
};

export function SelectField<T extends FieldValues, V extends string | number>({ name, control, label, required, options, placeholder, title, className }: SelectFieldProps<T, V>) {
  const form = useFormContext<T>();
  const { field, fieldState } = useController({ name, control: control ?? form.control });
  return (
    <Field label={label} required={required} errors={fieldState.error?.message ? [fieldState.error.message] : null} className={className}>
      <Select value={field.value as V | undefined} options={options} onChange={field.onChange} placeholder={placeholder} title={title} />
    </Field>
  );
}
