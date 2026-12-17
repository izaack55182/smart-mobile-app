import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { EmptyState, ErrorState } from '@/components/ui/state-view';
import { formatCents, formatDateKey, formatDateTime, formatDayShort } from '@/lib/format';
import { cn } from '@/lib/utils';
import { SALE_COLORS, tint } from '../colors';
import { PAYMENT_METHOD_LABELS, REPORT_SHOW_TOP_PRODUCTS } from '../constants';
import { PdfButton } from '@/components/ui/pdf-button';
import { buildCloseoutHtml } from '../pdf/closeout-pdf';
import { loadSaleDetails } from '../api/sales';
import { useCloseout, type Closeout } from '../hooks/use-closeout';
import { useSalesReport } from '../hooks/use-sales';
import { ReportFilterBar, useReportFilters, type ReportFilterParams } from './report-filters';
import type { DailyReport, SalesReport } from '../types';

const COLORS = SALE_COLORS;

export function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <View className="gap-3 rounded-3xl border border-border bg-card p-4">
      <View className="flex-row items-baseline justify-between">
        <Text className="text-body-md font-inter-semibold text-foreground">{title}</Text>
        {subtitle ? <Text className="text-body-xs text-muted-foreground">{subtitle}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function Tile({ icon, color, label, value, hint }: { icon: keyof typeof Ionicons.glyphMap; color: string; label: string; value: string; hint?: string }) {
  return (
    <View className="flex-1 gap-2 rounded-3xl border border-border bg-card p-4">
      <View className="size-9 items-center justify-center rounded-full" style={{ backgroundColor: tint(color) }}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <View>
        <Text className="text-h4 font-inter-bold text-foreground">{value}</Text>
        <Text className="text-body-xs text-muted-foreground">{label}</Text>
        {hint ? <Text className="text-body-xs font-inter-medium" style={{ color }}>{hint}</Text> : null}
      </View>
    </View>
  );
}

function Hero({ report, adj, multi }: { report: DailyReport; adj: Closeout | null; multi: boolean }) {
  const { summary } = report;
  // Con el cierre final, los cambios no cuentan como ventas nuevas: el grande es lo que realmente queda.
  const label = adj ? (multi ? 'Neto del periodo' : 'Neto del día') : multi ? 'Total vendido del periodo' : 'Total vendido';
  const big = adj ? adj.netCents : summary.totalCents;
  const chips = adj
    ? [
        { label: 'Ventas', value: formatCents(adj.salesCents) },
        { label: 'Promedio', value: formatCents(adj.averageTicketCents) },
        { label: 'Artículos', value: String(adj.itemsCount) },
      ]
    : [
        { label: 'Neto', value: formatCents(summary.netCents) },
        { label: 'Promedio', value: formatCents(summary.averageTicketCents) },
        { label: 'Artículos', value: String(summary.itemsCount) },
      ];
  return (
    <View className="gap-4 rounded-3xl bg-primary p-5">
      <View>
        <Text className="text-body-sm font-inter-medium text-primary-foreground/70">{label}</Text>
        <Text className="text-h1 font-inter-bold text-primary-foreground">{formatCents(big)}</Text>
      </View>
      <View className="flex-row gap-3">
        {chips.map((m) => (
          <View key={m.label} className="flex-1 rounded-2xl bg-white/15 px-3 py-2">
            <Text className="text-body-xs text-primary-foreground/70" numberOfLines={1}>{m.label}</Text>
            <Text className="text-body-md font-inter-semibold text-primary-foreground" numberOfLines={1} adjustsFontSizeToFit>
              {m.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function CalcLine({ label, value, sign, strong }: { label: string; value: number; sign?: '+' | '−'; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className={cn('text-body-md', strong ? 'font-inter-bold text-foreground' : 'text-foreground')}>{label}</Text>
      <Text className={cn('text-body-md', strong ? 'font-inter-bold text-foreground' : 'font-inter-semibold', sign === '−' ? 'text-destructive' : '')}>
        {sign ? `${sign} ` : ''}{formatCents(value)}
      </Text>
    </View>
  );
}

/** Cómo se llega al neto, sin contar dos veces los cambios. */
export function CalcCard({ report, adj, multi = false }: { report: DailyReport; adj: Closeout; multi?: boolean }) {
  return (
    <Section title="Cómo se calcula el neto">
      <CalcLine label={`Ventas (${adj.salesCount})`} value={adj.salesCents} sign="+" />
      {adj.exchangeCount > 0 ? <CalcLine label={`Diferencia cobrada en cambios (${adj.exchangeCount})`} value={adj.exchangeDifferenceCents} sign="+" /> : null}
      {adj.refundCashCents > 0 ? <CalcLine label="Dinero devuelto al cliente" value={adj.refundCashCents} sign="−" /> : null}
      <View className="border-t border-border pt-3">
        <CalcLine label={multi ? 'Neto del periodo' : 'Neto del día'} value={adj.netCents} strong />
      </View>
      {report.summary.discountCents > 0 ? <Text className="text-body-xs text-muted-foreground">Ya incluye {formatCents(report.summary.discountCents)} en descuentos.</Text> : null}
      {adj.exchangeCount > 0 ? <Text className="text-body-xs text-muted-foreground">Un cambio no cuenta como venta nueva: el valor de lo que regresa paga el producto nuevo y solo se suma lo que el cliente pagó de diferencia.</Text> : null}
    </Section>
  );
}

export function PaymentsCard({ report }: { report: DailyReport }) {
  const rows = report.payments.filter((p) => p.collectedCents !== 0 || p.refundedCents !== 0);
  const total = rows.reduce((n, p) => n + Math.max(p.netCents, 0), 0);
  if (!rows.length) return null;
  return (
    <Section title="Dinero por método de pago" subtitle={`En caja ${formatCents(rows.reduce((n, p) => n + p.netCents, 0))}`}>
      {/* Barra proporcional */}
      <View className="h-3 flex-row overflow-hidden rounded-full bg-secondary">
        {rows.map((p) =>
          p.netCents > 0 && total > 0 ? <View key={p.method} style={{ flex: p.netCents / total, backgroundColor: COLORS.payment[p.method] ?? '#9ca3af' }} /> : null,
        )}
      </View>
      {rows.map((p) => {
        const color = COLORS.payment[p.method] ?? '#9ca3af';
        const share = total > 0 && p.netCents > 0 ? Math.round((p.netCents / total) * 100) : 0;
        return (
          <View key={p.method} className="flex-row items-center gap-3">
            <View className="size-3 rounded-full" style={{ backgroundColor: color }} />
            <View className="flex-1">
              <Text className="text-body-md font-inter-medium text-foreground">{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</Text>
              <Text className="text-body-xs text-muted-foreground">
                Cobrado {formatCents(p.collectedCents)}
                {p.refundedCents > 0 ? ` · Reembolsado ${formatCents(p.refundedCents)}` : ''}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-body-md font-inter-semibold text-foreground">{formatCents(p.netCents)}</Text>
              <Text className="text-body-xs text-muted-foreground">{share}%</Text>
            </View>
          </View>
        );
      })}
    </Section>
  );
}

function ProductsCard({ report }: { report: DailyReport }) {
  if (!report.products.length) return null;
  const max = Math.max(...report.products.map((p) => p.totalCents), 1);
  return (
    <Section title="Más vendidos" subtitle="Netos de cambios">
      {report.products.map((p, i) => (
        <View key={`${p.sku ?? p.name}-${i}`} className="gap-1.5">
          <View className="flex-row items-center gap-3">
            <View className="size-7 items-center justify-center rounded-full bg-secondary">
              <Text className="text-body-xs font-inter-bold text-foreground">{i + 1}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-body-md text-foreground" numberOfLines={1}>{p.name}</Text>
              <Text className="text-body-xs text-muted-foreground">{p.quantity} {p.quantity === 1 ? 'pieza' : 'piezas'}</Text>
            </View>
            <Text className="text-body-md font-inter-semibold text-foreground">{formatCents(p.totalCents)}</Text>
          </View>
          <View className="ml-10 h-1.5 overflow-hidden rounded-full bg-secondary">
            <View className="h-full rounded-full" style={{ width: `${Math.max((p.totalCents / max) * 100, 4)}%`, backgroundColor: COLORS.sales }} />
          </View>
        </View>
      ))}
    </Section>
  );
}

function SellersCard({ report }: { report: DailyReport }) {
  if (!report.sellers.length) return null;
  return (
    <Section title="Vendedores">
      {report.sellers.map((s) => {
        return (
          <View key={s.name} className="flex-row items-center gap-3">
            <Avatar name={s.name} />
            <View className="flex-1">
              <Text className="text-body-md font-inter-medium text-foreground" numberOfLines={1}>{s.name}</Text>
              <Text className="text-body-xs text-muted-foreground">
                {s.count} {s.count === 1 ? 'venta' : 'ventas'} · Vendido {formatCents(s.soldCents)}
                {s.returnedCents > 0 ? ` · En cambios ${formatCents(s.returnedCents)}` : ''}
              </Text>
            </View>
            <Text className="text-body-md font-inter-semibold text-foreground">{formatCents(s.netCents)}</Text>
          </View>
        );
      })}
    </Section>
  );
}

const SALES_PREVIEW = 8;

function SalesCard({ report, adj, multi }: { report: DailyReport; adj: Closeout | null; multi: boolean }) {
  const [all, setAll] = useState(false);
  // Las ventas generadas por un cambio se fusionan con su venta original: un solo renglón con el resultado final.
  const rows = adj ? report.sales.filter((s) => !adj.exchangeFolios.has(s.folio)) : report.sales;
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, SALES_PREVIEW);
  return (
    <Section title={multi ? 'Ventas del periodo' : 'Ventas del día'} subtitle={`${rows.length} en total`}>
      {shown.map((s) => {
        const cancelled = s.status === 'cancelled';
        const swaps = adj?.exchangeByOriginal.get(s.folio) ?? [];
        const finalCents = s.netCents + swaps.reduce((n, x) => n + x.exchangeTotalCents, 0);
        return (
          <Pressable key={s.id} onPress={() => router.push(`/sale/${s.id}`)} className="flex-row items-center gap-3 active:opacity-70">
            <View className="size-2.5 rounded-full" style={{ backgroundColor: cancelled ? COLORS.cancelled : COLORS.sales }} />
            <View className="flex-1">
              <Text className="text-body-md font-inter-medium text-foreground">{s.folio}</Text>
              <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>
                {formatDateTime(s.createdAt).split(', ').pop()} · {s.sellerName ?? 'Sin vendedor'} · {s.itemsCount} art.
                {cancelled ? ' · Cancelada' : ''}
              </Text>
              {swaps.map((x) => (
                <Text key={x.exchangeFolio} className="text-body-xs font-inter-medium" style={{ color: COLORS.returns }}>
                  ↔ Cambio · {x.exchangeFolio}
                </Text>
              ))}
            </View>
            <Text className={cn('text-body-md font-inter-semibold', cancelled ? 'text-destructive line-through' : 'text-foreground')}>
              {formatCents(cancelled ? s.totalCents : finalCents)}
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#9ca3af" />
          </Pressable>
        );
      })}
      {rows.length > SALES_PREVIEW ? (
        <Pressable onPress={() => setAll((v) => !v)} className="items-center pt-1" accessibilityRole="button">
          <Text className="text-body-sm font-inter-medium text-primary">{all ? 'Ver menos' : `Ver las ${rows.length} ventas`}</Text>
        </Pressable>
      ) : null}
    </Section>
  );
}

function ReturnsCard({ report, adj, multi }: { report: DailyReport; adj: Closeout | null; multi: boolean }) {
  if (!report.returns.length) return null;
  return (
    <Section title={multi ? 'Cambios del periodo' : 'Cambios del día'} subtitle={`${report.returns.length} en total`}>
      {report.returns.map((r) => (
        <Pressable key={r.id} onPress={() => router.push(`/sale/${r.saleId}`)} className="flex-row items-center gap-3 active:opacity-70">
          <View className="size-9 items-center justify-center rounded-full" style={{ backgroundColor: tint(COLORS.returns) }}>
            <Ionicons name="return-down-back" size={18} color={COLORS.returns} />
          </View>
          <View className="flex-1">
            <Text className="text-body-md font-inter-medium text-foreground">{r.folio} · venta {r.saleFolio}</Text>
            <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>{r.reason}</Text>
            {adj?.exchangeByReturn.get(r.id) ? <Text className="text-body-xs font-inter-medium" style={{ color: COLORS.returns }}>↔ Cambio · {adj.exchangeByReturn.get(r.id)}</Text> : null}
          </View>
          <Text className="text-body-md font-inter-semibold" style={{ color: COLORS.returns }}>{formatCents(r.valueCents)}</Text>
        </Pressable>
      ))}
    </Section>
  );
}

/** Ventas netas por día del periodo (solo cuando abarca más de un día). */
export function ByDayCard({ report }: { report: SalesReport }) {
  if (report.byDay.length < 2) return null;
  const max = Math.max(...report.byDay.map((d) => Math.max(d.netCents, 0)), 1);
  return (
    <Section title="Por día" subtitle="Neto de cambios">
      {report.byDay.map((d) => (
        <View key={d.dateKey} className="flex-row items-center gap-3">
          <Text className="w-14 text-body-xs capitalize text-muted-foreground">{formatDayShort(d.dateKey)}</Text>
          <View className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
            <View className="h-full rounded-full" style={{ width: `${d.netCents > 0 ? Math.max((d.netCents / max) * 100, 3) : 0}%`, backgroundColor: COLORS.sales }} />
          </View>
          <Text className="w-24 text-right text-body-sm font-inter-semibold text-foreground">{formatCents(d.netCents)}</Text>
        </View>
      ))}
    </Section>
  );
}

/** Reporte detallado (cierre): cifras, cálculo del neto, pagos, cambios y ventas, con PDF. */
export function DailyReportScreen() {
  const initial = useLocalSearchParams<ReportFilterParams>();
  const state = useReportFilters(initial);
  const { data, isPending, isError, error, refetch, isRefetching } = useSalesReport(state.filters);
  const report = data?.report;
  // `sale.report` lo decide el servidor: sin él, el reporte es solo del propio usuario y no hay selector.
  const canSeeAllSellers = data?.canSeeAllSellers ?? false;
  const multi = !!report && report.fromKey !== report.toKey;
  const closeout = useCloseout(report);
  const adj = closeout && closeout.ready && closeout.consistent ? closeout : null;
  const empty = report && report.summary.salesCount === 0 && report.summary.returnsCount === 0 && report.summary.cancelledCount === 0;
  const rangeLabel = report ? (multi ? `${formatDateKey(report.fromKey)} al ${formatDateKey(report.toKey)}` : formatDateKey(report.dateKey)) : '';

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
        <Text className="flex-1 text-h4 font-inter-bold text-foreground">Reportes</Text>
        {isRefetching ? <ActivityIndicator size="small" /> : null}
        {report && !empty && (!closeout || closeout.ready) ? (
          <PdfButton
            title="Reporte en PDF"
            fileName={multi ? `Reporte-${report.fromKey}-${report.toKey}` : `Cierre-${report.dateKey}`}
            buildHtml={async () => buildCloseoutHtml(report, adj, new Date().toISOString(), report.itemsIncluded ? await loadSaleDetails(report.sales.map((x) => x.id)) : new Map())}
          />
        ) : null}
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
            <Hero report={report} adj={adj} multi={multi} />

            <View className="flex-row gap-3">
              <Tile
                icon="receipt-outline"
                color={COLORS.sales}
                label="Ventas"
                value={String(adj ? adj.salesCount : report.summary.salesCount)}
                hint={adj && adj.exchangeCount > 0 ? `+${adj.exchangeCount} ${adj.exchangeCount === 1 ? 'cambio' : 'cambios'}` : undefined}
              />
              <Tile
                icon="close-circle-outline"
                color={COLORS.cancelled}
                label="Canceladas"
                value={String(report.summary.cancelledCount)}
                hint={report.summary.cancelledCents > 0 ? formatCents(report.summary.cancelledCents) : undefined}
              />
            </View>
            <View className="flex-row gap-3">
              <Tile
                icon="return-down-back-outline"
                color={COLORS.returns}
                label={adj ? 'Reembolsos' : 'Cambios'}
                value={String(adj ? report.summary.returnsCount - adj.exchangeCount : report.summary.returnsCount)}
                hint={adj ? (adj.refundCashCents > 0 ? `${formatCents(adj.refundCashCents)} reembolsado` : undefined) : report.summary.returnsCents > 0 ? formatCents(report.summary.returnsCents) : undefined}
              />
              {adj ? (
                <Tile icon="swap-horizontal-outline" color={COLORS.discount} label="Cambios" value={String(adj.exchangeCount)} hint={adj.exchangeCount > 0 ? `${formatCents(adj.exchangeDifferenceCents)} de diferencia` : undefined} />
              ) : (
                <Tile icon="pricetag-outline" color={COLORS.discount} label="Descuentos" value={formatCents(report.summary.discountCents)} />
              )}
            </View>

            {adj ? <CalcCard report={report} adj={adj} multi={multi} /> : null}
            <PaymentsCard report={report} />
            {REPORT_SHOW_TOP_PRODUCTS ? <ProductsCard report={report} /> : null}
            {multi ? <ByDayCard report={report} /> : null}
            {canSeeAllSellers && !state.sellerId ? <SellersCard report={report} /> : null}
            <ReturnsCard report={report} adj={adj} multi={multi} />
            <SalesCard report={report} adj={adj} multi={multi} />
          </ScrollView>
        )
      ) : null}
    </SafeAreaView>
  );
}
