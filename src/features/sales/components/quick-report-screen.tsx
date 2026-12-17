import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Field } from '@/components/form-field/field';
import { Avatar } from '@/components/ui/avatar';
import { DatePickerDrawer } from '@/components/ui/date-picker-drawer';
import { PdfButton } from '@/components/ui/pdf-button';
import { Select, SelectTrigger } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { formatCents, formatDateKey, formatDateTime, todayKey } from '@/lib/format';
import { useCloseout } from '../hooks/use-closeout';
import { buildQuickReportHtml, completedSales, netOf, returnedOf } from '../pdf/quick-report-pdf';
import { useSalesReport } from '../hooks/use-sales';

/** Vista rápida: solo las ventas completadas de un día (por defecto hoy), sin cambios ni canceladas. */
export function QuickReportScreen() {
  const today = useMemo(() => todayKey(), []);
  const [date, setDate] = useState(today);
  const [sellerId, setSellerId] = useState<number | undefined>();
  const [pickerOpen, setPickerOpen] = useState(false);

  const { data, isPending, isError, error, refetch } = useSalesReport({ date, sellerId });
  const report = data?.report;
  // Mismo neto que el cierre: los cambios no cuentan como ventas nuevas. Si no cuadra con el servidor, se usa el del servidor.
  const closeout = useCloseout(report);
  const adj = closeout && closeout.ready && closeout.consistent ? closeout : null;
  const sales = report ? completedSales(report, adj) : [];
  const net = report ? netOf(report, adj) : 0;
  const returned = report ? returnedOf(report, adj) : 0;
  const pieces = sales.reduce((n, s) => n + s.itemsCount, 0);
  // Solo con `sale.report` el servidor deja ver a otros vendedores.
  const canSeeAll = !!data?.canSeeAllSellers && data.sellers.length > 0;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center gap-3 px-5 py-3">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          className="size-10 items-center justify-center rounded-full bg-secondary"
        >
          <Ionicons name="chevron-back" size={22} color="#090909" />
        </Pressable>
        <Text className="flex-1 text-h4 font-inter-bold text-foreground">Ventas del día</Text>
        {report && sales.length && (!closeout || closeout.ready) ? <PdfButton title="Ventas del día en PDF" fileName={`Ventas-${report.dateKey}`} buildHtml={() => buildQuickReportHtml(report, new Date().toISOString(), adj)} /> : null}
      </View>

      <View className="flex-row gap-3 px-5 pb-3">
        <Field label="Día" className="flex-1">
          <SelectTrigger label={date === today ? 'Hoy' : formatDateKey(date)} icon="calendar-outline" onPress={() => setPickerOpen(true)} />
        </Field>
        {canSeeAll && data ? (
          <Field label="Vendedor" className="flex-1">
            <Select
              value={sellerId ?? 0}
              options={[
                { value: 0, label: 'Todos los vendedores', leading: (size) => <Avatar icon="people-outline" size={size} /> },
                ...data.sellers.map((v) => ({ value: v.id, label: v.name, leading: (size: number) => <Avatar name={v.name} size={size} /> })),
              ]}
              onChange={(v) => setSellerId(v || undefined)}
              title="Vendedor"
            />
          </Field>
        ) : null}
      </View>
      <DatePickerDrawer open={pickerOpen} onClose={() => setPickerOpen(false)} value={date} today={today} onSelect={setDate} />

      {isPending ? (
        <ActivityIndicator className="mt-16" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : !sales.length ? (
        <EmptyState title="Sin ventas" description="No hubo ventas completadas este día." />
      ) : (
        <ScrollView contentContainerClassName="gap-4 px-5 pb-10">
          <View className="flex-row items-end justify-between rounded-3xl bg-primary p-5">
            <View>
              <Text className="text-body-sm font-inter-medium text-primary-foreground/70">Neto del día</Text>
              <Text className="text-h1 font-inter-bold text-primary-foreground">{formatCents(net)}</Text>
            </View>
            <View className="items-end">
              <Text className="text-body-md font-inter-semibold text-primary-foreground">{sales.length} {sales.length === 1 ? 'venta' : 'ventas'}</Text>
              <Text className="text-body-xs text-primary-foreground/70">{pieces} {pieces === 1 ? 'artículo' : 'artículos'}</Text>
              {returned > 0 ? <Text className="text-body-xs text-primary-foreground/70">En cambios {formatCents(returned)}</Text> : null}
            </View>
          </View>

          <View className="rounded-3xl border border-border bg-card px-4">
            {sales.map((s, i) => (
              <Pressable
                key={s.id}
                onPress={() => router.push(`/sale/${s.id}`)}
                className={`flex-row items-center gap-3 py-3 active:opacity-70 ${i > 0 ? 'border-t border-border' : ''}`}
              >
                <Avatar name={s.sellerName ?? '?'} size={32} />
                <View className="flex-1">
                  <Text className="text-body-md font-inter-medium text-foreground">{s.folio}</Text>
                  <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>
                    {formatDateTime(s.createdAt).split(', ').pop()} · {s.sellerName ?? 'Sin vendedor'} · {s.itemsCount} art.
                  </Text>
                  {s.refundedCents > 0 ? <Text className="text-body-xs text-destructive">Cambio − {formatCents(s.refundedCents)}</Text> : null}
                </View>
                <Text className="text-body-md font-inter-semibold text-foreground">{formatCents(s.totalCents)}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}
      <Pressable onPress={() => router.push('/reports-period')} accessibilityRole="button" className="mx-5 mb-4 flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3 active:opacity-80">
        <View className="size-10 items-center justify-center rounded-full bg-secondary">
          <Ionicons name="bar-chart-outline" size={20} color="#255c4b" />
        </View>
        <View className="flex-1">
          <Text className="text-body-md font-inter-semibold text-foreground">Ver más detalle</Text>
          <Text className="text-body-xs text-muted-foreground">Semana, mes, vendedor y rango de días</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#717171" />
      </Pressable>
    </SafeAreaView>
  );
}
