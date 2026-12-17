import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const pad = (n: number) => String(n).padStart(2, '0');
const toKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export type DayRange = { from?: string; to?: string };

type Props = {
  /** Día seleccionado, YYYY-MM-DD (modo de un solo día). */
  value?: string;
  onSelect?: (key: string) => void;
  /** Modo rango: primer toque = inicio, segundo = fin. Un toque antes del inicio (o que pase `maxDays`) reinicia. */
  range?: DayRange;
  onSelectRange?: (range: DayRange) => void;
  /** Largo máximo del rango, en días (inclusive). */
  maxDays?: number;
  /** Hoy en la zona del negocio (YYYY-MM-DD); se resalta. */
  today: string;
  /** Último día seleccionable (por defecto, hoy). */
  maxDate?: string;
};

// Calendario mensual (semana de lunes a domingo). Trabaja con claves YYYY-MM-DD, sin zonas horarias.
export function Calendar({ value, onSelect, range, onSelectRange, maxDays, today, maxDate = today }: Props) {
  const initial = (value ?? range?.from ?? today).split('-').map(Number);
  const [year, setYear] = useState(initial[0]);
  const [month, setMonth] = useState(initial[1] - 1);

  const firstWeekday = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7; // lunes = 0
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const [maxY, maxM] = maxDate.split('-').map(Number);
  const atMax = year > maxY || (year === maxY && month + 1 >= maxM);

  const shift = (delta: number) => {
    const d = new Date(Date.UTC(year, month + delta, 1));
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth());
  };

  const press = (key: string) => {
    if (!onSelectRange) return onSelect?.(key);
    const { from, to } = range ?? {};
    const tooLong = from && maxDays ? daysBetween(from, key) + 1 > maxDays : false;
    if (!from || to || key < from || tooLong) onSelectRange({ from: key });
    else onSelectRange({ from, to: key });
  };

  const title = new Date(Date.UTC(year, month, 1)).toLocaleDateString('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between pb-1">
        <Pressable onPress={() => shift(-1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Mes anterior" className="size-10 items-center justify-center rounded-full bg-secondary active:opacity-70">
          <Ionicons name="chevron-back" size={20} color="#090909" />
        </Pressable>
        <Text className="text-body-lg font-inter-semibold capitalize text-foreground">{title}</Text>
        <Pressable
          onPress={() => shift(1)}
          disabled={atMax}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          className={cn('size-10 items-center justify-center rounded-full bg-secondary active:opacity-70', atMax && 'opacity-40')}
        >
          <Ionicons name="chevron-forward" size={20} color="#090909" />
        </Pressable>
      </View>

      <View className="flex-row">
        {WEEKDAYS.map((w, i) => (
          <View key={i} className="flex-1 items-center py-1">
            <Text className="text-body-xs font-inter-medium text-muted-foreground">{w}</Text>
          </View>
        ))}
      </View>

      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} className="flex-row">
          {cells.slice(row * 7, row * 7 + 7).map((day, col) => {
            if (!day) return <View key={col} className="h-11 flex-1" />;
            const key = toKey(year, month, day);
            const disabled = key > maxDate;
            const selected = onSelectRange ? key === range?.from || key === range?.to : key === value;
            const inRange = !!(range?.from && range.to && key > range.from && key < range.to);
            const isToday = key === today;
            return (
              <View key={col} className={cn('h-11 flex-1 items-center justify-center', inRange && 'bg-primary/15')}>
                <Pressable
                  onPress={() => press(key)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled }}
                  className={cn(
                    'size-10 items-center justify-center rounded-full',
                    selected ? 'bg-primary' : isToday && 'border border-primary',
                    disabled && 'opacity-30',
                  )}
                >
                  <Text className={cn('text-body-md', selected ? 'font-inter-bold text-primary-foreground' : isToday ? 'font-inter-semibold text-primary' : 'text-foreground')}>
                    {day}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
