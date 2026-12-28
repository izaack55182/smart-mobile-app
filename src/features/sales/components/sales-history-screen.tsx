import { useCallback, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Chip } from '@/components/ui/chip';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { PaginatedList } from '@/components/ui/paginated-list';
import { useDebounced } from '@/hooks/use-debounced';
import { formatCents, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ScreenHeader } from '@/routes/layout/components/screen-header';
import { PAYMENT_METHOD_LABELS, SALE_STATUS_LABELS } from '../constants';
import { useReturns, useSales } from '../hooks/use-sales';
import { useOutbox } from '../hooks/use-outbox';
import { useSaleLinks, type SaleLinks } from '../hooks/use-sale-links';
import { DayFilter, useDayFilter } from './day-filter';
import { DaySummaryCard } from './day-summary-card';
import { SellerFilter } from './seller-filter';
import type { ReturnFilters, ReturnListItem, SaleFilters, SaleListItem, SaleStatus } from '../types';

/** Renglón de la tarjeta de cambio: etiqueta de color a la izquierda y el importe a la derecha. */
function ChangeLine({ tone, label, value }: { tone: 'neutral' | 'warning' | 'success'; label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Badge label={label} tone={tone} />
      <Text className="text-body-sm font-inter-bold text-foreground">{value}</Text>
    </View>
  );
}

function SaleRow({ sale, links, totals }: { sale: SaleListItem; links: SaleLinks; totals: Map<string, number> }) {
  const cancelled = sale.status === 'cancelled';
  const changes = links.returnsBySale.get(sale.id) ?? [];
  const origin = links.exchangeOf.get(sale.folio);
  const hasChange = changes.length > 0 && !cancelled;

  // Neto de la venta: total − valor de lo que regresó + valor de lo que se llevó (si falta la venta del cambio, se usa el crédito aplicado).
  const returned = changes.reduce((n, c) => n + c.item.refundCents + c.item.creditCents, 0);
  const taken = changes.reduce((n, c) => n + (c.exchangeFolio ? (totals.get(c.exchangeFolio) ?? c.item.creditCents) : 0), 0);
  const net = hasChange ? sale.totalCents - returned + taken : sale.totalCents;

  return (
    <Pressable onPress={() => router.push(`/sale/${sale.id}`)} className="gap-3 rounded-3xl border border-border bg-card p-4 active:bg-card-interactive">
      <View className="flex-row items-center gap-3">
        <Avatar name={sale.sellerName ?? '?'} size={44} />
        <View className="flex-1">
          <Text className="text-body-lg font-inter-bold text-foreground">{sale.folio}</Text>
          <Text className="text-body-sm font-inter-medium text-foreground" numberOfLines={1}>{sale.sellerName ?? 'Sin vendedor'}</Text>
          <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>
            {formatDateTime(sale.createdAt)} · {sale.itemsCount} art.
          </Text>
        </View>
        <View className="items-end">
          <Text className={cn('text-h4 font-inter-bold', cancelled ? 'text-muted-foreground line-through' : 'text-foreground')}>{formatCents(net)}</Text>
          <Text className="text-body-xs text-muted-foreground">{cancelled ? 'Cancelada' : hasChange ? 'Neto' : 'Total'}</Text>
        </View>
      </View>

      <View className="flex-row flex-wrap gap-2">
        <Badge label={SALE_STATUS_LABELS[sale.status]} tone={cancelled ? 'danger' : 'success'} />
        {hasChange ? <Badge label={changes.length > 1 ? `${changes.length} cambios` : 'Con cambio'} tone="warning" icon="swap-horizontal" /> : null}
        {sale.needsReview ? <Badge label="Requiere revisión" tone="danger" icon="alert-circle-outline" /> : null}
        {sale.source === 'mobile' ? <Badge label="App" icon="phone-portrait-outline" /> : null}
      </View>

      {hasChange ? (
        <View className="gap-2 rounded-2xl bg-secondary p-3">
          <ChangeLine tone="neutral" label="Original" value={formatCents(sale.totalCents)} />
          <ChangeLine tone="warning" label="Regresó" value={`− ${formatCents(returned)}`} />
          {taken > 0 ? <ChangeLine tone="success" label="Se llevó" value={`+ ${formatCents(taken)}`} /> : null}
        </View>
      ) : null}

      {origin ? (
        <Pressable onPress={() => router.push(`/sale/${origin.saleId}`)} className="self-start active:opacity-70">
          <Badge label={`Cambio de la venta ${origin.saleFolio}`} tone="purple" icon="swap-horizontal" />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

function ReturnRow({ item }: { item: ReturnListItem }) {
  const exchange = item.creditCents > 0;
  return (
    <Pressable onPress={() => router.push(`/sale/${item.saleId}`)} className="gap-3 rounded-3xl border border-border bg-card p-4 active:bg-card-interactive">
      <View className="flex-row items-center gap-3">
        <View className="size-11 items-center justify-center rounded-full bg-amber-100">
          <Ionicons name="swap-horizontal" size={22} color="#b45309" />
        </View>
        <View className="flex-1">
          <Text className="text-body-lg font-inter-bold text-foreground">{item.folio}</Text>
          <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>
            {formatDateTime(item.createdAt)}
            {item.createdByName ? ` · ${item.createdByName}` : ''}
          </Text>
        </View>
        <View className="items-end">
          <Text className="text-h4 font-inter-bold text-foreground">{formatCents(item.refundCents + item.creditCents)}</Text>
          <Text className="text-body-xs text-muted-foreground">Regresó</Text>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-2">
        <Badge label={`Venta ${item.saleFolio}`} icon="receipt-outline" />
        <Badge label={exchange ? 'Con producto nuevo' : 'Solo reembolso'} tone={exchange ? 'purple' : 'warning'} />
        {item.refundCents > 0 ? <Badge label={`${formatCents(item.refundCents)} · ${PAYMENT_METHOD_LABELS[item.refundMethod] ?? item.refundMethod}`} tone="success" icon="cash-outline" /> : null}
        <Badge label={`${item.itemsCount} ${item.itemsCount === 1 ? 'artículo' : 'artículos'}`} />
      </View>
      <Text className="rounded-2xl bg-secondary px-3 py-2 text-body-sm text-muted-foreground" numberOfLines={2}>{item.reason}</Text>
    </Pressable>
  );
}

function SalesList({ search }: { search: string }) {
  const [status, setStatus] = useState<SaleStatus | undefined>();
  const [sellerId, setSellerId] = useState<number | undefined>();
  const day = useDayFilter();

  // Igual que la web: por defecto solo las ventas de hoy; los chips permiten ver días anteriores.
  const filters = useMemo<SaleFilters>(
    () => ({ search: search || undefined, status, sellerId, from: day.selected.from, to: day.selected.to }),
    [search, status, sellerId, day.selected],
  );
  const query = useSales(filters);
  const links = useSaleLinks({ from: day.selected.from, to: day.selected.to, sellerId });

  // Una venta de cambio no se muestra aparte si su venta original está en la lista: se ve como un solo registro.
  const loadedIds = useMemo(() => new Set(query.data?.pages.flatMap((p) => p.items.map((s) => s.id)) ?? []), [query.data]);
  // Total de cada venta cargada por folio: sirve para saber cuánto se llevó el cliente en un cambio.
  const totals = useMemo(() => new Map((query.data?.pages.flatMap((p) => p.items) ?? []).map((s) => [s.folio, s.totalCents])), [query.data]);
  const showSale = useCallback(
    (s: SaleListItem) => {
      const origin = links.exchangeOf.get(s.folio);
      return !(origin && loadedIds.has(origin.saleId));
    },
    [links.exchangeOf, loadedIds],
  );

  return (
    <>
      <DayFilter {...day} />
      <SellerFilter dateKey={day.selected.id !== 'all' ? day.selected.id : undefined} value={sellerId} onChange={setSellerId} />
      {day.selected.id !== 'all' ? <DaySummaryCard dateKey={day.selected.id} label={day.selected.label} sellerId={sellerId} /> : null}
      <View className="flex-row flex-wrap gap-2 px-5 pb-3">
        <Chip label="Completadas" selected={status === 'completed'} onPress={() => setStatus((v) => (v === 'completed' ? undefined : 'completed'))} />
        <Chip label="Canceladas" selected={status === 'cancelled'} onPress={() => setStatus((v) => (v === 'cancelled' ? undefined : 'cancelled'))} />
      </View>
      <PaginatedList
        query={query}
        keyExtractor={(s) => String(s.id)}
        renderItem={(s) => <SaleRow sale={s} links={links} totals={totals} />}
        filterItem={showSale}
        emptyTitle="Sin ventas"
        emptyDescription={day.selected.id === 'all' ? 'No hay ventas con estos filtros.' : `No hay ventas en "${day.selected.label}". Prueba con otro día en el calendario.`}
      />
    </>
  );
}

function ReturnsList({ search }: { search: string }) {
  const [sellerId, setSellerId] = useState<number | undefined>();
  const day = useDayFilter();
  const filters = useMemo<ReturnFilters>(
    () => ({ search: search || undefined, sellerId, from: day.selected.from, to: day.selected.to }),
    [search, sellerId, day.selected],
  );
  const query = useReturns(filters);

  return (
    <>
      <DayFilter {...day} />
      <SellerFilter dateKey={day.selected.id !== 'all' ? day.selected.id : undefined} value={sellerId} onChange={setSellerId} noun="cambios" />
      <PaginatedList
        query={query}
        keyExtractor={(r) => String(r.id)}
        renderItem={(r) => <ReturnRow item={r} />}
        emptyTitle="Sin cambios"
        emptyDescription={day.selected.id === 'all' ? 'No hay cambios de producto con estos filtros.' : `No hay cambios de producto en "${day.selected.label}".`}
      />
    </>
  );
}

export function SalesHistoryScreen() {
  const [tab, setTab] = useState<'sales' | 'returns'>('sales');
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search.trim());
  const outbox = useOutbox();
  const pendingCount = outbox.sales.length;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <KeyboardAvoidingView className="flex-1" behavior="padding">
      <View className="gap-3 px-5 pb-3 pt-2">
        <ScreenHeader title="Ventas" right={<Pressable
            onPress={() => router.push('/report')}
            accessibilityRole="button"
            accessibilityLabel="Reporte detallado y PDF"
            className="size-10 items-center justify-center rounded-full bg-secondary"
          >
            <Ionicons name="document-text-outline" size={20} color="#090909" />
          </Pressable>} />
        {pendingCount > 0 ? (
          <Pressable onPress={() => router.push('/pending-sales')} className="flex-row items-center gap-2 rounded-2xl bg-amber-100 px-3 py-2" accessibilityRole="button">
            <Ionicons name="cloud-upload-outline" size={18} color="#b45309" />
            <Text className="flex-1 text-body-sm font-inter-medium text-amber-700">
              {pendingCount} venta{pendingCount === 1 ? '' : 's'} sin enviar al servidor
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#b45309" />
          </Pressable>
        ) : null}
        <SegmentedControl
          options={[
            { label: 'Ventas', value: 'sales' },
            { label: 'Cambios', value: 'returns' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <Input
          className="h-12"
          placeholder={tab === 'sales' ? 'Buscar por folio o vendedor' : 'Buscar por folio, motivo o usuario'}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>
      {tab === 'sales' ? <SalesList search={debounced} /> : <ReturnsList search={debounced} />}
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
