import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { ApiError } from '@/lib/api';
import { reportFeedbackError } from '@/lib/sentry';
import { FeedbackDrawer, type FeedbackAction, type FeedbackVariant } from './feedback-drawer';

type Message = {
  title: string;
  description?: string;
  actions?: FeedbackAction[];
  dismissible?: boolean;
  /** Solo para `error`: el fallo inesperado que causó el mensaje, para reportarlo a Sentry. Los errores de la API ya se reportan solos. */
  cause?: unknown;
};
type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Pinta el botón de confirmar en rojo (acciones destructivas). */
  destructive?: boolean;
  /** `alert` por defecto. */
  variant?: FeedbackVariant;
};

type Feedback = {
  success: (m: Message | string) => void;
  error: (m: Message | string) => void;
  alert: (m: Message | string) => void;
  info: (m: Message | string) => void;
  /** Pregunta de sí/no: resuelve true si se confirma; false si se cancela o se cierra. */
  confirm: (o: ConfirmOptions) => Promise<boolean>;
  close: () => void;
};

const Ctx = createContext<Feedback | null>(null);

type Current = Message & { variant: FeedbackVariant };

// Un solo drawer de feedback para toda la app: se invoca con useFeedback() en vez de Alert o mensajes sueltos.
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Current | null>(null);
  const [open, setOpen] = useState(false);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    resolver.current?.(false);
    resolver.current = null;
  }, []);

  const show = useCallback((variant: FeedbackVariant, m: Message | string) => {
    resolver.current?.(false);
    resolver.current = null;
    const { cause, ...message } = typeof m === 'string' ? { title: m } : m;
    if (variant === 'error') reportFeedbackError(message.title, cause instanceof ApiError ? undefined : cause);
    setCurrent({ variant, ...message });
    setOpen(true);
  }, []);

  const api = useMemo<Feedback>(
    () => ({
      success: (m) => show('success', m),
      error: (m) => show('error', m),
      alert: (m) => show('alert', m),
      info: (m) => show('info', m),
      close,
      confirm: (o) =>
        new Promise<boolean>((resolve) => {
          resolver.current?.(false);
          resolver.current = resolve;
          setCurrent({
            // Una acción destructiva (p. ej. cerrar sesión) usa el color de error para que el botón y el drawer coincidan.
            variant: o.variant ?? (o.destructive ? 'error' : 'alert'),
            title: o.title,
            description: o.description,
            actions: [
              {
                label: o.confirmLabel ?? 'Confirmar',
                variant: o.destructive ? 'destructive' : 'primary',
                onPress: () => {
                  resolver.current?.(true);
                  resolver.current = null;
                },
              },
              { label: o.cancelLabel ?? 'Cancelar', variant: 'outline' },
            ],
          });
          setOpen(true);
        }),
    }),
    [show, close],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      {/* `current` se conserva al cerrar para que el contenido no desaparezca durante la animación de salida. */}
      {current ? <FeedbackDrawer open={open} onClose={close} {...current} /> : null}
    </Ctx.Provider>
  );
}

export function useFeedback() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFeedback fuera de FeedbackProvider');
  return v;
}
