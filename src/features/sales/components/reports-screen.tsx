import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { formatCents, formatDateKey, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { SALE_COLORS } from '../colors';
import { useSalesReport } from '../hooks/use-sales';
import type { SalesReport } from '../types';
import { ByDayCard, CalcCard, CalcLine, PaymentsCard, Section } from './daily-report-screen';
import { useCloseout, type Closeout } from '../hooks/use-closeout';
import { netOf, returnedOf } from '../pdf/quick-report-pdf';
import { ReportFilterBar, useReportFilters } from './report-filters';

const COLORS = SALE_COLORS;
const PREVIEW = 10;

/** Neto del periodo: el mismo número que el reporte detallado y las ventas del día (los cambios no cuentan como venta nueva). */
function Summary({ report, adj, multi }: { report: SalesReport; adj: Closeout | null; multi: boolean }) {
  const s = report.summary;
  const stats = [
    { label: 'Ventas', value: String(adj ? adj.salesCount : s.salesCount) },
    { label: 'Ticket prom.', value: formatCents(adj ? adj.averageTicketCents : s.averageTicketCents) },
    { label: 'En cambios', value: formatCents(returnedOf(report, adj)) },
  ];
  return (
    <View className="gap-4 rounded-3xl bg-primary p-5">
      <View>
        <Text className="text-body-sm font-inter-medium text-primary-foreground/70">{multi ? 'Neto del periodo' : 'Neto del día'}</Text>
        <Text className="text-h1 font-inter-bold text-primary-foreground">{formatCents(netOf(report, adj))}</Text>
      </View>
      <View className="flex-row gap-3">
        {stats.map((m) => (
          <View key={m.label} className="flex-1 rounded-2xl bg-white/15 px-3 py-2">
            <Text className="text-body-xs text-primary-foreground/70" numberOfLines={1}>{m.label}</Text>
            <Text className="text-body-md font-inter-semibold text-primary-foreground" numberOfLines={1} adjustsFontSizeToFit>{m.value}</Text>
          </View>
        ))}
      </View>
      {s.cancelledCount > 0 ? <Text className="text-body-xs text-primary-foreground/70">{s.cancelledCount} {s.cancelledCount === 1 ? 'venta cancelada' : 'ventas canceladas'} ({formatCents(s.cancelledCents)}) no incluidas.</Text> : null}
    </View>
  );
}

/** Cómo se llega al neto, con la misma cuenta del reporte detallado. Sin cierre ajustado: vendido − cambios. */
function NetBreakdown({ report, adj, multi }: { report: SalesReport; adj: Closeout | null; multi: boolean }) {
  if (adj) return <CalcCard report={report} adj={adj} multi={multi} />;
  const s = report.summary;
  return (
    <Section title="Cómo se calcula el neto">
      <CalcLine label={`Vendido (${s.salesCount})`} value={s.totalCents} />
      {s.returnsCents > 0 ? <CalcLine label="Valor de los cambios" value={s.returnsCents} sign="−" /> : null}
      <View className="border-t border-border pt-3">
        <CalcLine label={multi ? 'Neto del periodo' : 'Neto del día'} value={s.netCents} strong />
      </View>
    </Section>
  );
}

/** Lista corta de ventas: folio, fecha, vendedor e importe. Toca una para ver su detalle. */
/**
 * Lista simple: cada venta con su valor FINAL (ya con el producto del cambio, sin historial).
 * Las ventas generadas por un cambio no se listan (su valor ya está en la original) y las canceladas valen $0.
 */
function SalesList({ report, adj, multi }: { report: SalesReport; adj: Closeout | null; multi: boolean }) {
  const [all, setAll] = useState(false);
  if (!report.sales.length) return null;

  const exchangeFolios = adj?.exchangeFolios ?? new Set<string>();
  const rows = report.sales
    .filter((s) => !exchangeFolios.has(s.folio))
    .map((s) => {
      const cancelled = s.status === 'cancelled';
      const exchangeCents = (adj?.exchangeByOriginal.get(s.folio) ?? []).reduce((n, x) => n + x.exchangeTotalCents, 0);
      const changed = !cancelled && (s.refundedCents > 0 || exchangeCents > 0);
      return { s, cancelled, changed, finalCents: cancelled ? 0 : s.totalCents - s.refundedCents + exchangeCents };
    });
  const total = rows.reduce((n, r) => n + r.finalCents, 0);
  const matches = !!adj && total === adj.netCents;
  const shown = all ? rows : rows.slice(0, PREVIEW);

  return (
    <Section title="Ventas" subtitle={`${rows.length} ${rows.length === 1 ? 'venta' : 'ventas'}`}>
      {shown.map(({ s, cancelled, changed, finalCents }) => (
        <Pressable key={s.id} onPress={() => router.push(`/sale/${s.id}`)} className="flex-row items-center gap-3 active:opacity-70">
          <View className="size-2.5 rounded-full" style={{ backgroundColor: cancelled ? COLORS.cancelled : changed ? '#d97706' : '#16a34a' }} />
          <View className="flex-1">
            <Text className="text-body-md font-inter-medium text-foreground">{s.folio}</Text>
            <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>
              {formatDateTime(s.createdAt)} · {s.sellerName ?? 'Sin vendedor'}
            </Text>
          </View>
          <View className="items-end">
            {cancelled ? (
              <>
                <Text className="text-body-md font-inter-semibold text-destructive">− {formatCents(s.totalCents)}</Text>
                <Text className="text-body-xs text-destructive">Cancelada</Text>
              </>
            ) : (
              <>
                <Text className={cn('text-body-md font-inter-semibold', changed ? 'text-amber-700' : 'text-emerald-700')}>{formatCents(finalCents)}</Text>
                {changed ? <Text className="text-body-xs text-amber-700">Con cambio</Text> : null}
              </>
            )}
          </View>
        </Pressable>
      ))}
      {rows.length > PREVIEW ? (
        <Pressable onPress={() => setAll((v) => !v)} className="items-center pt-1" accessibilityRole="button">
          <Text className="text-body-sm font-inter-medium text-primary">{all ? 'Ver menos' : `Ver las ${rows.length} ventas`}</Text>
        </Pressable>
      ) : null}
      {matches ? (
        <View className="flex-row items-center justify-between border-t border-border pt-3">
          <Text className="text-body-md font-inter-semibold text-foreground">{multi ? 'Neto del periodo' : 'Neto del día'}</Text>
          <Text className="text-body-md font-inter-bold text-foreground">{formatCents(total)}</Text>
        </View>
      ) : null}
    </Section>
  );
}

/** Vista resumida de reportes: lo esencial del periodo. El detalle completo y el PDF están en `/report`. */
export function ReportsScreen() {
  const state = useReportFilters();
  const { data, isPending, isError, error, refetch } = useSalesReport(state.filters);
  const report = data?.report;
  const multi = !!report && report.fromKey !== report.toKey;
  // Cierre ajustado (cambios sin contar dos veces), también en rangos: el reporte trae el enlace de cada cambio. Si no cuadra con el servidor, el del servidor.
  const closeout = useCloseout(report);
  const adj = closeout && closeout.ready && closeout.consistent ? closeout : null;
  const empty = report && report.summary.salesCount === 0 && report.summary.returnsCount === 0 && report.summary.cancelledCount === 0;
  const rangeLabel = report ? (multi ? `${formatDateKey(report.fromKey)} al ${formatDateKey(report.toKey)}` : formatDateKey(report.dateKey)) : '';

  const openDetail = () => {
    const params = Object.fromEntries(Object.entries(state.params).filter(([, v]) => v !== undefined)) as Record<string, string>;
    router.push({ pathname: '/report', params });
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center gap-3 px-5 py-3">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/sales'))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          className="size-10 items-center justify-center rounded-full bg-secondary"
        >
          <Ionicons name="chevron-back" size={22} color="#090909" />
        </Pressable>
        <Text className="flex-1 text-h4 font-inter-bold text-foreground">Detalle por periodo</Text>
      </View>

      <ReportFilterBar state={state} data={data} rangeLabel={rangeLabel} />

      {isPending ? (
        <ActivityIndicator className="mt-16" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : report ? (
        empty ? (
          <EmptyState title="Sin movimientos" description="No hubo ventas ni cambios en este periodo." />
        ) : (
          <ScrollView contentContainerClassName="gap-4 px-5 pb-10">
            <Summary report={report} adj={adj} multi={multi} />
            <NetBreakdown report={report} adj={adj} multi={multi} />
            {multi ? <ByDayCard report={report} /> : null}
            <PaymentsCard report={report} />
            <SalesList report={report} adj={adj} multi={multi} />
            <Button label="Ver reporte detallado y PDF" variant="outline" onPress={openDetail} />
          </ScrollView>
        )
      ) : null}
    </SafeAreaView>
  );
}
