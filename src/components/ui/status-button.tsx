import { ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSpinDelay } from '@/hooks/use-spin-delay';
import { Button, type ButtonProps } from './button';

export type StatusButtonProps = Omit<ButtonProps, 'loading' | 'trailing'> & {
  status: 'pending' | 'success' | 'error' | 'idle';
  spinDelay?: Parameters<typeof useSpinDelay>[1];
};

// Botón con estado: mientras está `pending` queda deshabilitado y, tras un breve retardo, muestra un spinner junto a la etiqueta.
export function StatusButton({ status, spinDelay, variant = 'primary', disabled, ...props }: StatusButtonProps) {
  const showSpinner = useSpinDelay(status === 'pending', spinDelay);
  const color = variant === 'outline' ? '#111' : '#fff';

  const trailing =
    status === 'pending' ? (
      showSpinner ? <ActivityIndicator size="small" color={color} /> : null
    ) : status === 'success' ? (
      <Ionicons name="checkmark-circle" size={18} color={color} />
    ) : status === 'error' ? (
      <Ionicons name="alert-circle" size={18} color={color} />
    ) : null;

  return <Button {...props} variant={variant} disabled={disabled || status === 'pending'} trailing={trailing} />;
}
