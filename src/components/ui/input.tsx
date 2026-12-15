import { TextInput, type TextInputProps } from 'react-native';

export function Input({ className, ...rest }: TextInputProps & { className?: string }) {
  return (
    <TextInput
      placeholderTextColor="#9ca3af"
      className={`rounded-lg border border-input p-3 font-inter text-base text-foreground ${className ?? ''}`}
      {...rest}
    />
  );
}
