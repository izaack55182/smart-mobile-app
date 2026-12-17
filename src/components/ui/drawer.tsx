import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Dimensions, Easing, Modal, PanResponder, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cn } from '@/lib/utils';

type DrawerProps = {
  open: boolean;
  onClose: () => void;
  /** Si es false no se cierra con el fondo, el gesto ni el botón atrás. */
  dismissible?: boolean;
  className?: string;
  /** Clases de la barra de arrastre (p. ej. blanca sobre un fondo de color). */
  handleClassName?: string;
  children: ReactNode;
};

const HEIGHT = Dimensions.get('window').height;

// Drawer inferior (equivalente al Drawer de shadcn/vaul). Solo usa APIs del núcleo de React Native:
// Modal + Animated + PanResponder, sin módulos nativos extra.
export function Drawer({ open, onClose, dismissible = true, className, handleClassName, children }: DrawerProps) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(open);
  const [translateY] = useState(() => new Animated.Value(HEIGHT));
  const [backdrop] = useState(() => new Animated.Value(0));

  // Se monta al abrir (estado derivado de la prop); se desmonta al terminar la animación de salida.
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) {
      Animated.parallel([
        Animated.timing(translateY, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(backdrop, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, { toValue: HEIGHT, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        Animated.timing(backdrop, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [open, translateY, backdrop]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => dismissible && g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => {
          if (g.dy > 0) translateY.setValue(g.dy);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > 90 || g.vy > 0.9) onClose();
          else Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
        },
      }),
    [dismissible, onClose, translateY],
  );

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={dismissible ? onClose : undefined}>
      <View className="flex-1 justify-end">
        <Animated.View className="absolute inset-0 bg-black/50" style={{ opacity: backdrop }}>
          <Pressable className="flex-1" onPress={dismissible ? onClose : undefined} accessibilityLabel="Cerrar" />
        </Animated.View>
        <Animated.View
          className={cn('max-h-[85%] rounded-t-3xl border-t border-border bg-background px-5', className)}
          style={{ transform: [{ translateY }], paddingBottom: Math.max(insets.bottom, 12) + 8 }}
        >
          {/* Zona de arrastre */}
          <View {...pan.panHandlers} className="items-center pb-4 pt-3">
            <View className={cn('h-1.5 w-12 rounded-full bg-border', handleClassName)} />
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}
