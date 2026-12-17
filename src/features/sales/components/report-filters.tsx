import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Field } from '@/components/form-field/field';
import { DateRangePickerDrawer } from '@/components/ui/date-picker-drawer';
import { Avatar } from '@/components/ui/avatar';
import { Select, SelectTrigger } from '@/components/ui/select';
import { Text } from '@/components/ui/text';
import { todayKey } from '@/lib/format';
import type { ReportPeriod, SalesReportFilters, SalesReportResponse } from '../types';

export type ReportMode = ReportPeriod | 'custom';

/** El servidor rechaza rangos de más de 366 días. */
const MAX_RANGE_DAYS = 366;

const PERIODS: { value: ReportMode; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: 'yesterday', label: 'Ayer' },
  { value: 'week', label: 'Esta semana' },
  { value: 'last-week', label: 'Semana pasada' },
  { value: 'month', label: 'Este mes' },
  { value: 'last-month', label: 'Mes pasado' },
  { value: 'custom', label: 'Elegir fechas' },
];

/** Cómo se comparten los filtros entre la vista resumida y el detalle (parámetros de ruta, solo texto). */
export type ReportFilterParams = { mode?: string; from?: string; to?: string; sellerId?: string };

const isMode = (v: string | undefined): v is ReportMode => !!v && PERIODS.some((p) => p.value === v);

export function useReportFilters(initial: ReportFilterParams = {}) {
  const today = useMemo(() => todayKey(), []);
  const [mode, setMode] = useState<ReportMode>(isMode(initial.mode) ? initial.mode : 'today');
  const [range, setRange] = useState({ from: initial.from ?? today, to: initial.to ?? today });
  const [sellerId, setSellerId] = useState<number | undefined>(Number(initial.sellerId) || undefined);

  const filters: SalesReportFilters = {
    ...(mode !== 'custom' ? { period: mode } : range.from === range.to ? { date: range.from } : { from: range.from, to: range.to }),
    sellerId,
  };
  const params: ReportFilterParams = { mode, from: range.from, to: range.to, sellerId: sellerId ? String(sellerId) : undefined };
  return { today, mode, setMode, range, setRange, sellerId, setSellerId, filters, params };
}

export type ReportFilterState = ReturnType<typeof useReportFilters>;

const short = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\./g, '');
const withYear = (key: string) => `${short(key)} ${key.slice(0, 4)}`;

/**
 * Periodo, fechas (calendario, con rango) y vendedor. El selector de vendedor solo aparece cuando el servidor
 * dice `canSeeAllSellers` (permiso `sale.report`); sin él el reporte es solo del propio usuario.
 */
export function ReportFilterBar({ state, data, rangeLabel }: { state: ReportFilterState; data?: SalesReportResponse; rangeLabel?: string }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const { mode, range, today } = state;
  const canSeeAll = data?.canSeeAllSellers ?? false;
  const customText = range.from === range.to ? withYear(range.from) : `${short(range.from)} – ${withYear(range.to)}`;

  return (
    <View className="gap-3 px-5 pb-3">
      <View className="flex-row gap-3">
        <Field label="Periodo" className="flex-1">
          <Select value={mode} options={PERIODS} onChange={state.setMode} title="Periodo" icon="calendar-outline" />
        </Field>
        {canSeeAll && data && data.sellers.length > 0 ? (
          <Field label="Vendedor" className="flex-1">
            <Select
              value={state.sellerId ?? 0}
              options={[
                { value: 0, label: 'Todos los vendedores', leading: (size) => <Avatar icon="people-outline" size={size} /> },
                ...data.sellers.map((v) => ({ value: v.id, label: v.name, leading: (size: number) => <Avatar name={v.name} size={size} /> })),
              ]}
              onChange={(v) => state.setSellerId(v || undefined)}
              title="Vendedor"
            />
          </Field>
        ) : null}
      </View>

      {mode === 'custom' ? (
        <Field label="Fechas">
          <SelectTrigger label={customText} icon="calendar-outline" onPress={() => setPickerOpen(true)} />
        </Field>
      ) : rangeLabel ? (
        <Text className="text-body-sm capitalize text-muted-foreground">{rangeLabel}</Text>
      ) : null}

      {data && !canSeeAll ? <Text className="text-body-xs text-muted-foreground">Mostrando solo tus ventas.</Text> : null}

      <DateRangePickerDrawer open={pickerOpen} onClose={() => setPickerOpen(false)} value={range} today={today} maxDays={MAX_RANGE_DAYS} onApply={state.setRange} />
    </View>
  );
}
