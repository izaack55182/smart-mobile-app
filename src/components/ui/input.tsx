import { TextInput, type TextInputProps } from 'react-native';
import { cn } from '@/lib/utils';

type InputProps = TextInputProps & { className?: string; invalid?: boolean };

export function Input({ className, invalid, ...rest }: InputProps) {
  return (
    <TextInput
      placeholderTextColor="#9ca3af"
      aria-invalid={invalid || undefined}
      className={cn(
        'h-14 rounded-full border border-input bg-secondary px-5 py-3 font-inter text-body-md text-foreground focus:border-primary',
        invalid && 'border-destructive focus:border-destructive',
        className
      )}
      {...rest}
    />
  );
}
