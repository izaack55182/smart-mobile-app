import { TextInput, type TextInputProps } from 'react-native';

export function Input({ className, ...rest }: TextInputProps & { className?: string }) {
  return (
    <TextInput
      placeholderTextColor="#9ca3af"
      className={`rounded-lg border border-border p-3 text-base text-foreground ${className ?? ''}`}
      {...rest}
    />
  );
}
