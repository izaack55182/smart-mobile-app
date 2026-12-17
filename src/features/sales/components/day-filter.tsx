import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/text';
import { DatePickerDrawer } from '@/components/ui/date-picker-drawer';
import { shiftDateKey, todayKey } from '@/lib/format';
import { cn } from '@/lib/utils';

export type DayOption = { id: string; label: string; from?: string; to?: string };

const ALL = 'all';
const startOf = (key: string) => `${key}T00:00:00-06:00`; // UTC-6 fijo (Ciudad de México)

/** "15 dic 2026" */
function dayText(key: string) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(/\./g, '');
}

function labelFor(key: string, today: string) {
  if (key === today) return 'Hoy';
  if (key === shiftDateKey(today, -1)) return 'Ayer';
  return dayText(key);
}

/** Filtro de un solo día (por defecto hoy) o todas las fechas; el día se elige con el calendario. */
export function useDayFilter() {
  const today = useMemo(() => todayKey(), []);
  const [id, setId] = useState(today);

  const selected: DayOption =
    id === ALL ? { id: ALL, label: 'Todas las fechas' } : { id, label: labelFor(id, today), from: startOf(id), to: startOf(shiftDateKey(id, 1)) };

  return { today, selected, setId };
}

type DayFilterProps = ReturnType<typeof useDayFilter>;

export function DayFilter({ today, selected, setId }: DayFilterProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const isAll = selected.id === ALL;
  const canNext = !isAll && selected.id < today;

  return (
    <View className="flex-row items-center gap-2 px-5 pb-3">
      <Pressable
        onPress={() => !isAll && setId(shiftDateKey(selected.id, -1))}
        disabled={isAll}
        accessibilityLabel="Día anterior"
        className={cn('size-11 items-center justify-center rounded-full bg-secondary', isAll && 'opacity-40')}
      >
        <Ionicons name="chevron-back" size={20} color="#090909" />
      </Pressable>

      <Pressable
        onPress={() => setPickerOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Elegir día en el calendario"
        className="h-11 flex-1 flex-row items-center justify-center gap-2 rounded-full bg-secondary px-4"
      >
        <Ionicons name="calendar-outline" size={18} color="#090909" />
        <Text className="text-body-md font-inter-semibold text-foreground" numberOfLines={1}>
          {selected.label}
          {!isAll && (selected.id === today || selected.label === 'Ayer') ? ` · ${dayText(selected.id)}` : ''}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#717171" />
      </Pressable>

      <Pressable
        onPress={() => canNext && setId(shiftDateKey(selected.id, 1))}
        disabled={!canNext}
        accessibilityLabel="Día siguiente"
        className={cn('size-11 items-center justify-center rounded-full bg-secondary', !canNext && 'opacity-40')}
      >
        <Ionicons name="chevron-forward" size={20} color="#090909" />
      </Pressable>

      <DatePickerDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        value={isAll ? undefined : selected.id}
        today={today}
        onSelect={setId}
        onClear={isAll ? undefined : () => setId(ALL)}
        clearLabel="Ver todas las fechas"
      />
    </View>
  );
}
