import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Calendar, type DayRange } from '@/components/ui/calendar';
import { Drawer } from '@/components/ui/drawer';
import { Text } from '@/components/ui/text';

type Props = {
  open: boolean;
  onClose: () => void;
  value?: string;
  onSelect: (key: string) => void;
  today: string;
  title?: string;
  /** Si se da, muestra un botón extra (p. ej. "Ver todas las fechas"). */
  onClear?: () => void;
  clearLabel?: string;
};

// Selector de día: calendario dentro de un drawer. Al elegir un día se cierra solo.
export function DatePickerDrawer({ open, onClose, value, onSelect, today, title = 'Elegir día', onClear, clearLabel = 'Quitar filtro' }: Props) {
  return (
    <Drawer open={open} onClose={onClose}>
      <View className="gap-4 pb-2">
        <Text className="text-center text-h4 font-inter-bold text-foreground">{title}</Text>
        {/* Se remonta al abrir para que el calendario empiece en el mes del día elegido. */}
        {open ? (
          <Calendar
            value={value}
            today={today}
            onSelect={(key) => {
              onSelect(key);
              onClose();
            }}
          />
        ) : null}
        {onClear ? (
          <Button
            label={clearLabel}
            variant="outline"
            onPress={() => {
              onClear();
              onClose();
            }}
          />
        ) : null}
        <Button
          label="Ir a hoy"
          variant="outline"
          onPress={() => {
            onSelect(today);
            onClose();
          }}
        />
      </View>
    </Drawer>
  );
}

type RangeProps = {
  open: boolean;
  onClose: () => void;
  /** Rango actual; se usa como punto de partida al abrir. */
  value?: { from: string; to: string };
  onApply: (range: { from: string; to: string }) => void;
  today: string;
  title?: string;
  /** Largo máximo del rango, en días. */
  maxDays?: number;
};

const dayText = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(/\./g, '');

function RangeBody({ value, onApply, onClose, today, maxDays }: Omit<RangeProps, 'open' | 'title'>) {
  const [draft, setDraft] = useState<DayRange>(value ?? {});
  const text = !draft.from ? 'Toca el primer día' : !draft.to || draft.to === draft.from ? `${dayText(draft.from)} · toca el último día o aplica` : `${dayText(draft.from)} – ${dayText(draft.to)}`;
  return (
    <>
      <Calendar range={draft} onSelectRange={setDraft} today={today} maxDays={maxDays} />
      <Text className="text-center text-body-sm text-muted-foreground">{text}</Text>
      <Button
        label="Aplicar"
        disabled={!draft.from}
        onPress={() => {
          if (!draft.from) return;
          onApply({ from: draft.from, to: draft.to ?? draft.from });
          onClose();
        }}
      />
    </>
  );
}

// Selector de rango de días: el mismo calendario, seleccionando inicio y fin. Con un solo día elegido, aplica ese día.
export function DateRangePickerDrawer({ open, onClose, title = 'Elegir fechas', ...rest }: RangeProps) {
  return (
    <Drawer open={open} onClose={onClose}>
      <View className="gap-4 pb-2">
        <Text className="text-center text-h4 font-inter-bold text-foreground">{title}</Text>
        {/* Se monta al abrir para empezar desde el rango vigente. */}
        {open ? <RangeBody onClose={onClose} {...rest} /> : null}
      </View>
    </Drawer>
  );
}
