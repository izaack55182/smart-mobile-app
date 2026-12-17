import { Pressable, View } from 'react-native';
import { cva, type VariantProps } from 'class-variance-authority';
import { Ionicons } from '@expo/vector-icons';
import { Drawer } from '@/components/ui/drawer';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

// El drawer completo toma el color del estado, con texto e icono blancos.
const sheet = cva('border-t-0', {
  variants: {
    variant: {
      success: 'bg-primary',
      error: 'bg-destructive',
      alert: 'bg-amber-600',
      info: 'bg-zinc-800',
    },
  },
  defaultVariants: { variant: 'info' },
});

export type FeedbackVariant = NonNullable<VariantProps<typeof sheet>['variant']>;

const ICONS: Record<FeedbackVariant, keyof typeof Ionicons.glyphMap> = {
  success: 'checkmark',
  error: 'close',
  alert: 'warning',
  info: 'information',
};

// Color del texto de la acción principal (botón blanco sobre el color del estado).
const ACTION_TEXT: Record<FeedbackVariant, string> = {
  success: 'text-primary',
  error: 'text-destructive',
  alert: 'text-amber-700',
  info: 'text-zinc-800',
};

export type FeedbackAction = {
  label: string;
  onPress?: () => void;
  /** `outline` = acción secundaria (contorno blanco). El resto es la acción principal (botón blanco). */
  variant?: 'primary' | 'outline' | 'destructive';
  /** Por defecto true: cierra el drawer al presionar. */
  closeOnPress?: boolean;
};

export type FeedbackDrawerProps = {
  open: boolean;
  onClose: () => void;
  variant: FeedbackVariant;
  title: string;
  description?: string;
  actions?: FeedbackAction[];
  dismissible?: boolean;
};

export function FeedbackDrawer({ open, onClose, variant, title, description, actions, dismissible }: FeedbackDrawerProps) {
  const list: FeedbackAction[] = actions?.length ? actions : [{ label: 'Entendido' }];

  return (
    <Drawer open={open} onClose={onClose} dismissible={dismissible} className={sheet({ variant })} handleClassName="bg-white/40">
      <View className="items-center gap-3 pb-6">
        <View className="size-16 items-center justify-center rounded-full bg-white/20">
          <Ionicons name={ICONS[variant]} size={34} color="#fff" />
        </View>
        <Text className="text-center text-h4 font-inter-bold text-white">{title}</Text>
        {description ? <Text className="text-center text-body-md text-white/85">{description}</Text> : null}
      </View>
      <View className="gap-2">
        {list.map((a) => {
          const secondary = a.variant === 'outline';
          return (
            <Pressable
              key={a.label}
              accessibilityRole="button"
              onPress={() => {
                a.onPress?.();
                if (a.closeOnPress !== false) onClose();
              }}
              className={cn('h-14 items-center justify-center rounded-full px-5 active:opacity-80', secondary ? 'border border-white/70' : 'bg-white')}
            >
              <Text className={cn('text-base font-inter-semibold', secondary ? 'text-white' : ACTION_TEXT[variant])}>{a.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </Drawer>
  );
}
