import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';
import { Text } from '@/components/ui/text';

type Props = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: 'primary' | 'outline';
  loading?: boolean;
};

export function Button({ label, variant = 'primary', loading, disabled, className, ...rest }: Props & { className?: string }) {
  const isPrimary = variant === 'primary';
  return (
    <Pressable
      disabled={disabled || loading}
      className={`items-center rounded-lg p-3.5 active:opacity-80 ${
        isPrimary ? 'bg-primary' : 'border border-primary'
      } ${disabled || loading ? 'opacity-60' : ''} ${className ?? ''}`}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? '#fff' : '#111'} />
      ) : (
        <Text className={`text-base font-inter-semibold ${isPrimary ? 'text-primary-foreground' : 'text-primary'}`}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
