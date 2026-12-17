import type { TextInputProps } from 'react-native';
import { type Control, type FieldPath, type FieldValues, useController, useFormContext } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Field } from './field';

export type NumberType = 'default' | 'decimal' | 'currency' | 'percentage' | 'integer' | 'mileage';

type NumberFormat = {
  thousandSeparator: boolean;
  decimalScale: number;
  prefix?: string;
  suffix?: string;
  placeholder: string;
};

// Mismas configuraciones que la web (antes con react-number-format).
const FORMAT_CONFIGS: Record<NumberType, NumberFormat> = {
  currency: { thousandSeparator: true, decimalScale: 2, prefix: '$', placeholder: '$0.00' },
  percentage: { thousandSeparator: false, decimalScale: 2, suffix: '%', placeholder: '0%' },
  decimal: { thousandSeparator: false, decimalScale: 2, placeholder: '0.00' },
  mileage: { thousandSeparator: true, decimalScale: 0, suffix: ' km', placeholder: '0 km' },
  integer: { thousandSeparator: false, decimalScale: 0, placeholder: '0' },
  default: { thousandSeparator: true, decimalScale: 0, placeholder: '0' },
};

export function getNumberFormat(type: NumberType): NumberFormat {
  return FORMAT_CONFIGS[type] ?? FORMAT_CONFIGS.default;
}

/** Texto escrito por el usuario -> valor "crudo" (solo dígitos y un punto decimal). */
export function parseNumber(text: string, type: NumberType): string {
  const { decimalScale } = getNumberFormat(type);
  let [int = '', ...rest] = text.replace(/[^\d.]/g, '').split('.');
  int = int.replace(/^0+(?=\d)/, '');
  if (decimalScale === 0 || rest.length === 0) return decimalScale === 0 ? int : rest.length ? `${int}.` : int;
  return `${int || '0'}.${rest.join('').slice(0, decimalScale)}`;
}

/** Valor crudo -> texto mostrado (separador de miles, prefijo y sufijo). */
export function formatNumber(raw: string, type: NumberType): string {
  if (!raw) return '';
  const { thousandSeparator, prefix = '', suffix = '' } = getNumberFormat(type);
  const [int = '', dec] = raw.split('.');
  const grouped = thousandSeparator ? int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : int;
  return `${prefix}${grouped}${dec !== undefined ? `.${dec}` : ''}${suffix}`;
}

type NumberInputProps = Omit<TextInputProps, 'value' | 'onChangeText' | 'keyboardType'> & {
  /** Valor crudo, p. ej. "1234.5". */
  value?: string | number | null;
  onChangeValue?: (raw: string) => void;
  numberType?: NumberType;
  invalid?: boolean;
  className?: string;
};

export function NumberInput({ value, onChangeValue, numberType = 'default', placeholder, invalid, ...rest }: NumberInputProps) {
  const raw = value == null ? '' : String(value);
  const display = formatNumber(raw, numberType);
  return (
    <Input
      {...rest}
      invalid={invalid}
      keyboardType={getNumberFormat(numberType).decimalScale > 0 ? 'decimal-pad' : 'number-pad'}
      placeholder={placeholder ?? getNumberFormat(numberType).placeholder}
      value={display}
      onChangeText={(text) => {
        let next = parseNumber(text, numberType);
        // Si solo se borró parte del prefijo/sufijo (el valor no cambió), se borra el último dígito.
        if (next === raw && text.length < display.length) next = raw.slice(0, -1);
        onChangeValue?.(next);
      }}
    />
  );
}

type NumberFieldProps<T extends FieldValues> = {
  name: FieldPath<T>;
  control?: Control<T>;
  label?: string;
  required?: boolean;
  numberType?: NumberType;
  orientation?: 'vertical' | 'horizontal';
  className?: string;
  inputClassName?: string;
  inputProps?: Omit<NumberInputProps, 'value' | 'onChangeValue' | 'numberType' | 'invalid'>;
};

// El valor guardado en el formulario es un string crudo ("1234.5"); conviértelo en el esquema (zod) si lo necesitas número.
export function NumberField<T extends FieldValues>({
  name,
  control,
  label,
  required,
  numberType = 'default',
  orientation,
  className,
  inputClassName,
  inputProps,
}: NumberFieldProps<T>) {
  const form = useFormContext<T>();
  const { field, fieldState } = useController({ name, control: control ?? form.control });
  const errors = fieldState.error?.message ? [fieldState.error.message] : null;

  return (
    <Field label={label} required={required} disabled={inputProps?.editable === false} errors={errors} orientation={orientation} className={className}>
      <NumberInput
        {...inputProps}
        className={inputClassName}
        numberType={numberType}
        invalid={!!fieldState.error}
        value={field.value}
        onChangeValue={field.onChange}
        onBlur={field.onBlur}
      />
    </Field>
  );
}
