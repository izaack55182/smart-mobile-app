import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Badge } from '@/components/ui/badge';
import { ProductImage } from '@/components/ui/product-image';
import { ErrorState } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { formatCents, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PAYMENT_ICONS, SALE_COLORS, tint } from '../colors';
import { PAYMENT_METHOD_LABELS, SALE_STATUS_LABELS } from '../constants';
import { useQueries, useQuery } from '@tanstack/react-query';
import { fetchReturns, fetchSale, fetchSales } from '../api/sales';
import { useSale } from '../hooks/use-sales';
import { PdfButton } from '@/components/ui/pdf-button';
import { buildTicketHtml } from '../pdf/ticket-pdf';
import { ReviewButton, SaleActions } from './sale-actions';
import type { SaleDetail, SaleReturn } from '../types';

type IconName = keyof typeof Ionicons.glyphMap;

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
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

function Pill({ label, color }: { label: string; color: string }) {
  return (
    <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: tint(color) }}>
      <Text className="text-body-xs font-inter-semibold" style={{ color }}>
        {label}
      </Text>
    </View>
  );
}

function Meta({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <Ionicons name={icon} size={16} color="#717171" />
      <Text className="flex-1 text-body-sm text-foreground">{text}</Text>
    </View>
  );
}

function Banner({ icon, color, title, text }: { icon: IconName; color: string; title: string; text?: string | null }) {
  return (
    <View className="flex-row gap-3 rounded-3xl p-4" style={{ backgroundColor: tint(color) }}>
      <Ionicons name={icon} size={22} color={color} />
      <View className="flex-1 gap-0.5">
        <Text className="text-body-md font-inter-semibold" style={{ color }}>
          {title}
        </Text>
        {text ? <Text className="text-body-sm text-foreground">{text}</Text> : null}
      </View>
    </View>
  );
}

function AmountRow({ label, value, strong, color }: { label: string; value: string; strong?: boolean; color?: string }) {
  return (
    <View className="flex-row items-center justify-between gap-4">
      <Text className={cn('text-body-md', strong ? 'font-inter-semibold text-foreground' : 'text-muted-foreground')}>{label}</Text>
      <Text className={cn(strong ? 'text-body-lg font-inter-bold text-foreground' : 'text-body-md font-inter-medium text-foreground')} style={color ? { color } : undefined}>
        {value}
      </Text>
    </View>
  );
}

function Hero({ data }: { data: SaleDetail }) {
  const { sale } = data;
  const cancelled = sale.status === 'cancelled';
  const color = cancelled ? SALE_COLORS.cancelled : SALE_COLORS.sales;
  return (
    <View className="gap-4 rounded-3xl border border-border bg-card p-5">
      <View className="flex-row items-start justify-between gap-3">
        <View>
          <Text className="text-body-sm text-muted-foreground">{data.returns.length > 0 && !cancelled ? 'Total original' : 'Total'}</Text>
          <Text className={cn('text-h1 font-inter-bold', cancelled ? 'text-muted-foreground line-through' : 'text-foreground')}>
            {formatCents(sale.totalCents)}
          </Text>
        </View>
        <View className="items-end gap-1.5">
          <Pill label={SALE_STATUS_LABELS[sale.status]} color={color} />
          {data.returns.length > 0 && !cancelled ? <Badge label="Con cambio de producto" tone="warning" icon="swap-horizontal" /> : null}
        </View>
      </View>
      <View className="gap-2 border-t border-border pt-4">
        <Meta icon="calendar-outline" text={formatDateTime(sale.createdAt)} />
        <Meta icon="person-outline" text={data.sellerName ?? 'Sin vendedor'} />
        <Meta icon={sale.source === 'mobile' ? 'phone-portrait-outline' : 'desktop-outline'} text={sale.source === 'mobile' ? 'Hecha en la app móvil' : 'Hecha en la caja web'} />
      </View>
    </View>
  );
}

function ItemsCard({ data }: { data: SaleDetail }) {
  const pieces = data.items.reduce((n, i) => n + i.quantity, 0);
  return (
    <Card title="Artículos" subtitle={`${pieces} ${pieces === 1 ? 'pieza' : 'piezas'}`}>
      {data.items.map((item, i) => (
        <View key={item.id} className={cn('flex-row gap-3', i > 0 && 'border-t border-border pt-3')}>
          <ProductImage uri={item.imageUrl} size={60} />
          <View className="flex-1 gap-1">
            <Text className="text-body-md font-inter-medium text-foreground" numberOfLines={2}>
              {item.nameSnapshot}
            </Text>
            <Text className="text-body-sm text-muted-foreground">
              {item.quantity} × {formatCents(item.unitPriceCentsSnapshot)}
            </Text>
            {item.skuSnapshot ? <Text className="text-body-xs text-muted-foreground">{item.skuSnapshot}</Text> : null}
            {item.returnedQuantity > 0 ? (
              <View className="self-start">
                <Pill label={`Regresó ${item.returnedQuantity} · ${formatCents(item.refundedCents)}`} color={SALE_COLORS.returns} />
              </View>
            ) : null}
          </View>
          <Text className="text-body-md font-inter-semibold text-foreground">{formatCents(item.lineTotalCents)}</Text>
        </View>
      ))}
    </Card>
  );
}

function TotalsCard({ data }: { data: SaleDetail }) {
  const { sale } = data;
  return (
    <Card title="Resumen">
      <AmountRow label="Subtotal" value={formatCents(sale.subtotalCents)} />
      {sale.discountCents > 0 ? <AmountRow label="Descuento" value={`-${formatCents(sale.discountCents)}`} color={SALE_COLORS.discount} /> : null}
      <View className="border-t border-border pt-3">
        <AmountRow label="Total" value={formatCents(sale.totalCents)} strong />
      </View>
      {sale.status !== 'cancelled' || sale.changeCents > 0 ? (
        <View className="gap-2 border-t border-border pt-3">
          <AmountRow label="Dinero recibido" value={formatCents(sale.totalCents + sale.changeCents)} />
          <AmountRow label="Vuelto entregado" value={formatCents(sale.changeCents)} />
        </View>
      ) : null}
    </Card>
  );
}

function PaymentsCard({ data }: { data: SaleDetail }) {
  if (!data.payments.length) return null;
  return (
    <Card title="Pagos">
      {data.payments.map((p) => {
        const color = SALE_COLORS.payment[p.method] ?? '#717171';
        return (
          <View key={p.id} className="flex-row items-center gap-3">
            <View className="size-10 items-center justify-center rounded-full" style={{ backgroundColor: tint(color) }}>
              <Ionicons name={(PAYMENT_ICONS[p.method] ?? 'cash-outline') as IconName} size={20} color={color} />
            </View>
            <View className="flex-1">
              <Text className="text-body-md font-inter-medium text-foreground" numberOfLines={1}>{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</Text>
              {p.reference ? <Text className="text-body-xs text-muted-foreground">Ref. {p.reference}</Text> : null}
            </View>
            <Text className="text-body-md font-inter-semibold text-foreground">{formatCents(p.amountCents)}</Text>
          </View>
        );
      })}
    </Card>
  );
}

/**
 * Si esta venta nació de un cambio, devuelve la venta original y la devolución que la generó.
 * La venta de cambio paga con el método `exchange` (crédito) y se crea en el mismo instante que la devolución,
 * así que se buscan las devoluciones de ese momento y se confirma con `exchangeSaleFolio`.
 */
function useExchangeOrigin(data: SaleDetail) {
  const isExchange = data.payments.some((p) => p.method === 'exchange');
  const { folio, createdAt } = data.sale;
  return useQuery({
    queryKey: ['sales', 'exchange-origin', folio],
    enabled: isExchange,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const t = new Date(createdAt).getTime();
      const near = await fetchReturns({ from: new Date(t - 120_000).toISOString(), to: new Date(t + 120_000).toISOString() });
      for (const r of near.items.filter((x) => x.creditCents > 0)) {
        const origin = await fetchSale(r.saleId);
        const ret = origin.returns.find((x) => x.id === r.id);
        if (ret?.exchangeSaleFolio === folio) return { sale: origin.sale, ret };
      }
      return null;
    },
  });
}

function ExchangeOriginBanner({ data }: { data: SaleDetail }) {
  const { data: origin } = useExchangeOrigin(data);
  if (!origin) return null;
  const color = SALE_COLORS.returns;
  return (
    <Pressable onPress={() => router.push(`/sale/${origin.sale.id}`)} className="gap-2 rounded-3xl p-4" style={{ backgroundColor: tint(color) }} accessibilityRole="button">
      <View className="flex-row items-center gap-2">
        <Ionicons name="swap-horizontal" size={20} color={color} />
        <Text className="flex-1 text-body-md font-inter-semibold" style={{ color }}>Venta generada por un cambio</Text>
        <Ionicons name="chevron-forward" size={16} color={color} />
      </View>
      <Text className="text-body-sm text-foreground">Cambio de producto {origin.ret.folio} · venta original {origin.sale.folio}</Text>
      {origin.ret.items.map((it) => (
        <Text key={it.id} className="text-body-sm text-muted-foreground">Regresó: {it.quantity} × {it.nameSnapshot}</Text>
      ))}
      <Text className="text-body-xs text-muted-foreground">Motivo: {origin.ret.reason}</Text>
    </Pressable>
  );
}

/** Venta nueva que generó un cambio (lo que el cliente se llevó). Comparte caché con el resto de la pantalla. */
const exchangeSaleQuery = (folio: string) => ({
  queryKey: ['sales', 'by-folio', folio],
  queryFn: async () => {
    const list = await fetchSales({ search: folio });
    const found = list.items.find((s) => s.folio === folio);
    return found ? fetchSale(found.id) : null;
  },
  staleTime: 60_000,
});

/**
 * Cómo quedó la venta tras sus cambios de producto:
 *   total original − valor de lo que regresó + valor de lo que se llevó = neto de la venta.
 * `ready` es false mientras se cargan las ventas de cambio.
 */
function useSaleOutcome(data: SaleDetail) {
  const exchanges = useQueries({
    queries: data.returns.filter((r) => r.exchangeSaleFolio).map((r) => exchangeSaleQuery(r.exchangeSaleFolio as string)),
  });
  const returnedCents = data.returns.reduce((n, r) => n + r.valueCents, 0);
  const refundCents = data.returns.reduce((n, r) => n + r.refundCents, 0);
  const exchangeCount = data.returns.filter((r) => r.exchangeSaleFolio).length;
  const ready = exchanges.every((q) => !q.isPending);
  const loaded = exchanges.every((q) => !!q.data);
  const takenCents = exchanges.reduce((n, q) => n + (q.data?.sale.totalCents ?? 0), 0);
  const creditCents = data.returns.reduce((n, r) => n + (r.exchangeSaleFolio ? r.creditCents : 0), 0);
  return {
    ready: ready && loaded,
    returnedCents,
    refundCents,
    exchangeCount,
    takenCents,
    paidDifferenceCents: Math.max(takenCents - creditCents, 0),
    netCents: data.sale.totalCents - returnedCents + takenCents,
  };
}

function OutcomeLine({ tone, label, value, sign }: { tone: 'neutral' | 'warning' | 'success'; label: string; value: string; sign?: '−' | '+' }) {
  return (
    <View className="flex-row items-center gap-3 py-2.5">
      <Badge label={label} tone={tone} className="w-36" />
      <Text className="flex-1 text-right text-body-md font-inter-bold text-foreground">
        {sign ? `${sign} ` : ''}
        {value}
      </Text>
    </View>
  );
}

/** Resumen en renglones: qué se vendió, qué regresó, qué se llevó y con cuánto se quedó el negocio. */
function OutcomeCard({ data }: { data: SaleDetail }) {
  const o = useSaleOutcome(data);
  if (!data.returns.length || data.sale.status === 'cancelled') return null;
  return (
    <Card title="Cómo quedó esta venta" subtitle={`${data.returns.length} ${data.returns.length === 1 ? 'cambio' : 'cambios'}`}>
      <View className="rounded-2xl bg-secondary px-3">
        <OutcomeLine tone="neutral" label="Venta original" value={formatCents(data.sale.totalCents)} />
        <View className="border-t border-border">
          <OutcomeLine tone="warning" label="Regresó" value={formatCents(o.returnedCents)} sign="−" />
        </View>
        {o.exchangeCount > 0 ? (
          <View className="border-t border-border">
            <OutcomeLine tone="success" label="Se llevó a cambio" value={o.ready ? formatCents(o.takenCents) : '…'} sign="+" />
          </View>
        ) : null}
      </View>
      <View className="flex-row items-center justify-between rounded-2xl bg-primary px-4 py-3">
        <Text className="text-body-md font-inter-semibold text-primary-foreground">Neto de la venta</Text>
        <Text className="text-h4 font-inter-bold text-primary-foreground">{o.ready ? formatCents(o.netCents) : '…'}</Text>
      </View>
      {o.refundCents > 0 ? <Badge label={`Se devolvieron ${formatCents(o.refundCents)} al cliente`} tone="success" icon="cash-outline" className="self-start" /> : null}
      {o.ready && o.paidDifferenceCents > 0 ? <Badge label={`El cliente pagó ${formatCents(o.paidDifferenceCents)} de diferencia`} tone="info" icon="wallet-outline" className="self-start" /> : null}
    </Card>
  );
}

/** Bloque de color con una lista de productos y su valor: "Regresó" (ámbar) o "Se llevó" (verde). */
function ProductsBlock({ tone, title, total, onPress, children }: { tone: 'warning' | 'success'; title: string; total: number; onPress?: () => void; children: ReactNode }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} className={cn('gap-2 rounded-2xl p-3', tone === 'warning' ? 'bg-amber-50' : 'bg-emerald-50')}>
      <View className="flex-row items-center justify-between">
        <Badge label={title} tone={tone} icon={tone === 'warning' ? 'return-down-back' : 'bag-check-outline'} />
        <Text className="text-body-md font-inter-bold text-foreground">{formatCents(total)}</Text>
      </View>
      {children}
    </Pressable>
  );
}

function ChangeBlock({ r }: { r: SaleReturn }) {
  const { data: ex, isPending } = useQuery({ ...exchangeSaleQuery(r.exchangeSaleFolio ?? ''), enabled: !!r.exchangeSaleFolio });
  const paidDifference = ex ? Math.max(ex.sale.totalCents - r.creditCents, 0) : 0;
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <View className="size-10 items-center justify-center rounded-full bg-amber-100">
          <Ionicons name="swap-horizontal" size={20} color="#b45309" />
        </View>
        <View className="flex-1">
          <Text className="text-body-md font-inter-bold text-foreground">Cambio {r.folio}</Text>
          <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>
            {formatDateTime(r.createdAt)}
            {r.createdByName ? ` · ${r.createdByName}` : ''}
          </Text>
        </View>
      </View>

      <ProductsBlock tone="warning" title="Regresó" total={r.valueCents}>
        {r.items.map((it) => (
          <View key={it.id} className="flex-row items-center gap-2">
            <Text className="flex-1 text-body-sm text-foreground" numberOfLines={2}>{it.quantity} × {it.nameSnapshot}</Text>
            <Text className="text-body-sm font-inter-semibold text-foreground">{formatCents(it.refundCents)}</Text>
          </View>
        ))}
        <Text className="text-body-xs text-muted-foreground">{r.items.some((i) => i.restocked) ? 'Volvió al inventario' : 'No regresó al inventario'}</Text>
      </ProductsBlock>

      {r.exchangeSaleFolio ? (
        <ProductsBlock tone="success" title="Se llevó" total={ex?.sale.totalCents ?? 0} onPress={ex ? () => router.push(`/sale/${ex.sale.id}`) : undefined}>
          {isPending ? (
            <ActivityIndicator size="small" className="self-start" />
          ) : !ex ? (
            <Text className="text-body-xs text-muted-foreground">No se pudo cargar el detalle del cambio.</Text>
          ) : (
            <>
              {ex.items.map((it) => (
                <View key={it.id} className="flex-row items-center gap-2">
                  <ProductImage uri={it.imageUrl} size={32} />
                  <Text className="flex-1 text-body-sm text-foreground" numberOfLines={2}>{it.quantity} × {it.nameSnapshot}</Text>
                  <Text className="text-body-sm font-inter-semibold text-foreground">{formatCents(it.lineTotalCents)}</Text>
                </View>
              ))}
              <Text className="text-body-xs text-muted-foreground">Venta {r.exchangeSaleFolio} · toca para ver</Text>
            </>
          )}
        </ProductsBlock>
      ) : null}

      <View className="flex-row flex-wrap items-center gap-2">
        {r.refundCents > 0 ? <Badge label={`Se devolvió ${formatCents(r.refundCents)} · ${PAYMENT_METHOD_LABELS[r.refundMethod] ?? r.refundMethod}`} tone="success" icon="cash-outline" /> : null}
        {r.exchangeSaleFolio && ex && paidDifference > 0 ? <Badge label={`Cliente pagó ${formatCents(paidDifference)} de diferencia`} tone="info" icon="wallet-outline" /> : null}
        {r.exchangeSaleFolio && ex && paidDifference === 0 && r.refundCents === 0 ? <Badge label="Sin diferencia" /> : null}
      </View>

      <View className="rounded-2xl bg-secondary px-3 py-2">
        <Text className="text-body-xs text-muted-foreground">Motivo</Text>
        <Text className="text-body-sm text-foreground">{r.reason}</Text>
      </View>
    </View>
  );
}

function ChangesCard({ data }: { data: SaleDetail }) {
  if (!data.returns.length) return null;
  return (
    <Card title="Cambios de producto" subtitle={`${data.returns.length} en total`}>
      {data.returns.map((r, i) => (
        <View key={r.id} className={cn(i > 0 && 'border-t border-border pt-4')}>
          <ChangeBlock r={r} />
        </View>
      ))}
    </Card>
  );
}

export function SaleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isPending, isError, error, refetch } = useSale(Number(id));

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
        <View className="flex-1">
          <Text className="text-body-xs text-muted-foreground">Venta</Text>
          <Text className="text-h4 font-inter-bold text-foreground">{data ? data.sale.folio : '…'}</Text>
        </View>
        {data ? <PdfButton title="Comprobante en PDF" fileName={`Venta-${data.sale.folio}`} buildHtml={() => buildTicketHtml(data)} /> : null}
      </View>

      {isPending ? (
        <ActivityIndicator className="mt-16" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <ScrollView contentContainerClassName="gap-4 px-5 pb-10">
          <Hero data={data} />

          {data.sale.status === 'cancelled' ? (
            <Banner
              icon="close-circle"
              color={SALE_COLORS.cancelled}
              title={data.sale.cancelledAt ? `Cancelada · ${formatDateTime(data.sale.cancelledAt)}` : 'Venta cancelada'}
              text={data.sale.cancelReason ?? 'Sin motivo registrado.'}
            />
          ) : null}

          {data.sale.needsReview ? (
            <>
              <Banner icon="alert-circle" color={SALE_COLORS.review} title="Requiere revisión" text={data.sale.reviewReason} />
              <ReviewButton data={data} />
            </>
          ) : data.sale.reviewedAt ? (
            <Banner icon="checkmark-circle" color={SALE_COLORS.sales} title="Revisada" text={formatDateTime(data.sale.reviewedAt)} />
          ) : null}

          <ExchangeOriginBanner data={data} />
          <OutcomeCard data={data} />

          <ItemsCard data={data} />
          <TotalsCard data={data} />
          <PaymentsCard data={data} />
          <ChangesCard data={data} />
          <SaleActions data={data} />

          {data.sale.notes ? (
            <Card title="Notas">
              <Text className="text-body-md text-foreground">{data.sale.notes}</Text>
            </Card>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
