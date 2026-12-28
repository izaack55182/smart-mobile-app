import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/ui/product-image';
import { ErrorState } from '@/components/ui/state-view';
import { StatusButton } from '@/components/ui/status-button';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { PERMISSIONS } from '@/constants/permissions';
import { useSession } from '@/features/auth/session';
import { useCatalog } from '@/features/catalog/hooks/use-catalog';
import type { CatalogItem } from '@/features/catalog/types';
import { useDebounced } from '@/hooks/use-debounced';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useOnline } from '@/hooks/use-online';
import { ApiError } from '@/lib/api';
import { formatCents } from '@/lib/format';
import { cn } from '@/lib/utils';
import { returnSale } from '../api/sale-actions';
import { PAYMENT_METHOD_LABELS } from '../constants';
import { useSale } from '../hooks/use-sales';
import { useSaleRules } from './sale-actions';
import type { ReturnInput } from '../types';

type Method = ReturnInput['refundMethod'];
const METHODS: Method[] = ['cash', 'card', 'transfer'];

type LineState = { quantity: number; restock: boolean };
type Exchange = { item: CatalogItem; quantity: number };

export function ReturnSaleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isPending, isError, error, refetch } = useSale(Number(id));

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center gap-3 px-5 py-3">
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/sales'))} hitSlop={8} accessibilityLabel="Volver" className="size-10 items-center justify-center rounded-full bg-secondary">
          <Ionicons name="chevron-back" size={22} color="#090909" />
        </Pressable>
        <View className="flex-1">
          <Text className="text-body-xs text-muted-foreground">Cambio de producto</Text>
          <Text className="text-h4 font-inter-semibold text-foreground">{data ? data.sale.folio : '…'}</Text>
        </View>
      </View>
      {isPending ? <ActivityIndicator className="mt-16" /> : isError ? <ErrorState error={error} onRetry={() => refetch()} /> : <ReturnForm data={data} />}
    </SafeAreaView>
  );
}

function ReturnForm({ data }: { data: NonNullable<ReturnType<typeof useSale>['data']> }) {
  const feedback = useFeedback();
  const { can } = useSession();
  const online = useOnline();
  const keyboardVisible = useKeyboardVisible();
  const rules = useSaleRules(data);
  const canExchange = can(PERMISSIONS.saleCreate);

  const [lines, setLines] = useState<Record<number, LineState>>({});
  const [exchange, setExchange] = useState<Exchange[]>([]);
  const [method, setMethod] = useState<Method>('cash');
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const term = useDebounced(search.trim(), 250);
  const results = useCatalog({ search: term || undefined, sellable: true });
  const found = term ? (results.data?.pages.flatMap((p) => p.items) ?? []).slice(0, 6) : [];

  const returnable = data.items.map((i) => ({ item: i, max: i.quantity - i.returnedQuantity })).filter((x) => x.max > 0);

  const setQty = (itemId: number, max: number, delta: number) =>
    setLines((ls) => {
      const cur = ls[itemId] ?? { quantity: 0, restock: true };
      return { ...ls, [itemId]: { ...cur, quantity: Math.max(0, Math.min(max, cur.quantity + delta)) } };
    });
  const setRestock = (itemId: number, restock: boolean) => setLines((ls) => ({ ...ls, [itemId]: { quantity: ls[itemId]?.quantity ?? 0, restock } }));

  const addExchange = (item: CatalogItem) => {
    setExchange((xs) => (xs.some((x) => x.item.id === item.id) ? xs.map((x) => (x.item.id === item.id ? { ...x, quantity: x.quantity + 1 } : x)) : [...xs, { item, quantity: 1 }]));
    setSearch('');
  };
  const changeExchange = (variantId: number, delta: number) =>
    setExchange((xs) => xs.map((x) => (x.item.id === variantId ? { ...x, quantity: x.quantity + delta } : x)).filter((x) => x.quantity > 0));

  const totals = useMemo(() => {
    const returned = returnable.reduce((n, { item }) => n + (lines[item.id]?.quantity ?? 0) * item.unitPriceCentsSnapshot, 0);
    const taken = exchange.reduce((n, x) => n + x.quantity * x.item.priceCents, 0);
    return { returned, taken, difference: taken - returned };
  }, [returnable, lines, exchange]);

  const hasExchange = exchange.length > 0;
  const selected = returnable.filter(({ item }) => (lines[item.id]?.quantity ?? 0) > 0);
  const valid = selected.length > 0 && reason.trim().length >= 3 && online && rules.canReturn;

  const submit = async () => {
    if (!valid || busy) return;
    const ok = await feedback.confirm({
      title: '¿Registrar el cambio de producto?',
      description: !hasExchange ? `Se devolverán ${formatCents(totals.returned)} en ${PAYMENT_METHOD_LABELS[method].toLowerCase()}.` : totals.difference < 0 ? `El cambio es más barato: se devolverán ${formatCents(-totals.difference)} al cliente en ${PAYMENT_METHOD_LABELS[method].toLowerCase()}.` : totals.difference > 0 ? `El cliente paga ${formatCents(totals.difference)} de diferencia en ${PAYMENT_METHOD_LABELS[method].toLowerCase()}.` : 'El cambio es del mismo valor: sin diferencia.',
      confirmLabel: 'Registrar',
      variant: 'info',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await returnSale(data.sale.id, {
        items: selected.map(({ item }) => ({ saleItemId: item.id, quantity: lines[item.id].quantity, restock: lines[item.id].restock })),
        ...(exchange.length ? { exchangeItems: exchange.map((x) => ({ productVariantId: x.item.id, quantity: x.quantity })) } : {}),
        refundMethod: method,
        reason: reason.trim(),
      });
      const diff =
        res.differenceCents > 0
          ? `Cobra al cliente ${formatCents(res.differenceCents)} de diferencia.`
          : res.differenceCents < 0
            ? `Entrega al cliente ${formatCents(res.cashRefundCents || -res.differenceCents)} en ${PAYMENT_METHOD_LABELS[method].toLowerCase()}.`
            : 'Sin diferencia que cobrar ni devolver.';
      feedback.success({
        title: `Cambio ${res.folio}`,
        description: `${diff}${res.exchangeSale ? `\nVenta del cambio: ${res.exchangeSale.folio}` : ''}`,
        actions: [{ label: 'Listo', onPress: () => (router.canGoBack() ? router.back() : router.replace('/sales')) }],
        dismissible: false,
      });
    } catch (e) {
      const msg = e instanceof ApiError ? (e.code === 'network_error' ? 'Sin conexión. Intenta de nuevo cuando tengas red.' : e.message) : 'Ocurrió un error inesperado.';
      feedback.error({ title: 'No se pudo registrar', description: msg, cause: e });
    } finally {
      setBusy(false);
    }
  };

  if (!rules.canReturn) {
    return <ErrorState error={new Error('Esta venta ya no admite cambios de producto con tu usuario.')} />;
  }

  const methodIcons: Record<Method, keyof typeof Ionicons.glyphMap> = { cash: 'cash-outline', card: 'card-outline', transfer: 'swap-horizontal-outline' };
  const showMethod = !hasExchange || totals.difference !== 0;
  let step = 0;
  const next = () => ++step;

  // El teclado empuja la pantalla hacia arriba para que no tape los campos y se mantiene abierto al hacer scroll.
  // La barra de total y el botón van fuera del scroll y se compactan a una fila mientras se escribe.
  return (
    <KeyboardAvoidingView className="flex-1" behavior="padding">
      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pb-8" keyboardShouldPersistTaps="handled">
        <Step n={next()} title="¿Qué regresa el cliente?">
          {returnable.map(({ item, max }) => {
            const st = lines[item.id] ?? { quantity: 0, restock: true };
            return (
              <View key={item.id} className={cn('gap-3 rounded-2xl border p-3', st.quantity > 0 ? 'border-primary bg-primary/5' : 'border-border bg-background')}>
                <View className="flex-row items-center gap-3">
                  <ProductImage uri={item.imageUrl} size={56} />
                  <View className="flex-1 gap-1.5">
                    <Text className="text-body-md font-inter-medium text-foreground" numberOfLines={2}>{item.nameSnapshot}</Text>
                    <View className="flex-row flex-wrap items-center gap-1.5">
                      <Text className="text-body-md font-inter-semibold text-foreground">{formatCents(item.unitPriceCentsSnapshot)}</Text>
                      <Badge label={`Máx. ${max}`} />
                    </View>
                  </View>
                </View>
                <View className="flex-row items-center justify-between">
                  <Text className="text-body-sm text-muted-foreground">Cantidad a regresar</Text>
                  <Stepper value={st.quantity} onMinus={() => setQty(item.id, max, -1)} onPlus={() => setQty(item.id, max, 1)} />
                </View>
                {st.quantity > 0 ? (
                  <View className="flex-row items-center gap-3 rounded-xl bg-secondary px-3 py-2.5">
                    <View className="flex-1 gap-1">
                      <Text className="text-body-sm font-inter-medium text-foreground">Regresa al inventario</Text>
                      <Badge label={st.restock ? 'Vuelve al stock' : 'No regresa (dañado)'} tone={st.restock ? 'success' : 'danger'} icon={st.restock ? 'cube-outline' : 'warning-outline'} />
                    </View>
                    <Switch checked={st.restock} onCheckedChange={(v) => setRestock(item.id, v)} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </Step>

        {canExchange ? (
          <Step n={next()} title="Producto a cambio" badge={<Badge label="Opcional" />}>
            <Input value={search} onChangeText={setSearch} placeholder="Buscar producto para el cambio" autoCorrect={false} returnKeyType="search" className="h-12" />
            {found.map((c) => (
              <Pressable key={c.id} onPress={() => addExchange(c)} className="flex-row items-center gap-3 rounded-2xl border border-border bg-background p-3 active:opacity-80">
                <ProductImage uri={c.imageUrl} size={44} />
                <View className="flex-1 gap-1">
                  <Text className="text-body-md font-inter-medium text-foreground" numberOfLines={1}>{c.productName}</Text>
                  <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>{c.variantName}</Text>
                  <Badge label={`Stock ${c.stockQuantity}`} tone={c.stockQuantity > 0 ? 'success' : 'danger'} />
                </View>
                <View className="items-end gap-1">
                  <Text className="text-body-md font-inter-semibold text-foreground">{formatCents(c.priceCents)}</Text>
                  <Ionicons name="add-circle" size={26} color="#255c4b" />
                </View>
              </Pressable>
            ))}
            {exchange.map((x) => (
              <View key={x.item.id} className="gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-3">
                <View className="flex-row items-center gap-3">
                  <ProductImage uri={x.item.imageUrl} size={44} />
                  <View className="flex-1 gap-1">
                    <Text className="text-body-md font-inter-medium text-foreground" numberOfLines={1}>{x.item.productName}</Text>
                    <View className="flex-row flex-wrap items-center gap-1.5">
                      <Text className="text-body-md font-inter-semibold text-foreground">{formatCents(x.item.priceCents)}</Text>
                      <Badge label="Producto nuevo" tone="purple" icon="swap-horizontal-outline" />
                    </View>
                  </View>
                </View>
                <View className="flex-row items-center justify-between">
                  <Text className="text-body-sm text-muted-foreground">Cantidad</Text>
                  <Stepper value={x.quantity} onMinus={() => changeExchange(x.item.id, -1)} onPlus={() => changeExchange(x.item.id, 1)} />
                </View>
              </View>
            ))}
          </Step>
        ) : null}

        {exchange.length > 0 && selected.length > 0 ? <Settlement returned={totals.returned} taken={totals.taken} method={method} /> : null}

        {showMethod ? (
          <Step n={next()} title={!hasExchange ? 'Cómo se devuelve el dinero' : totals.difference < 0 ? 'Cómo se devuelve la diferencia' : 'Cómo paga la diferencia'}>
            <View className="flex-row gap-2">
              {METHODS.map((m) => {
                const on = method === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setMethod(m)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    className={cn('h-16 flex-1 items-center justify-center gap-1 rounded-2xl border', on ? 'border-primary bg-primary' : 'border-border bg-background')}
                  >
                    <Ionicons name={methodIcons[m]} size={20} color={on ? '#fff' : '#090909'} />
                    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} className={cn('px-1 text-body-xs font-inter-semibold', on ? 'text-primary-foreground' : 'text-foreground')}>
                      {PAYMENT_METHOD_LABELS[m]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Step>
        ) : null}

        <Step n={next()} title="Motivo">
          <Input value={reason} onChangeText={setReason} placeholder="Ej. no era el modelo" maxLength={500} returnKeyType="done" className="h-12" />
          {reason.length > 0 && reason.trim().length < 3 ? <Text className="text-body-xs text-destructive">Escribe al menos 3 caracteres.</Text> : null}
        </Step>
      </ScrollView>

      <View className={cn('border-t border-border bg-background px-5', keyboardVisible ? 'py-2' : 'gap-3 pb-6 pt-3')}>
        {!online && !keyboardVisible ? <Text className="text-center text-body-xs text-amber-700">Necesitas conexión para esta acción.</Text> : null}
        {/* Con el teclado abierto la barra se compacta a una fila (monto + botón) para dejar espacio al formulario. */}
        <View className="flex-row items-center justify-between gap-3">
          <View className="gap-1">
            <Text className="text-body-sm text-muted-foreground">Estimado</Text>
            {keyboardVisible ? null : !hasExchange ? (
              <Badge label="Se devuelve" tone="success" />
            ) : totals.difference > 0 ? (
              <Badge label="Cliente paga" tone="warning" />
            ) : totals.difference < 0 ? (
              <Badge label="Se devuelve al cliente" tone="success" />
            ) : (
              <Badge label="Sin diferencia" />
            )}
          </View>
          <Text className={cn('text-h3 font-inter-semibold', hasExchange && totals.difference > 0 ? 'text-amber-700' : 'text-foreground')}>
            {formatCents(hasExchange ? Math.abs(totals.difference) : totals.returned)}
          </Text>
          {keyboardVisible ? (
            <View className="flex-1">
              <StatusButton label="Registrar" status={busy ? 'pending' : 'idle'} disabled={!valid} onPress={() => void submit()} />
            </View>
          ) : null}
        </View>
        {keyboardVisible ? null : <StatusButton label="Registrar cambio" status={busy ? 'pending' : 'idle'} disabled={!valid} onPress={() => void submit()} />}
      </View>
    </KeyboardAvoidingView>
  );
}

/** Sección numerada: tarjeta con título en negritas y, opcionalmente, una etiqueta a la derecha. */
function Step({ n, title, badge, children }: { n: number; title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <View className="gap-3 rounded-3xl border border-border bg-card p-4">
      <View className="flex-row items-center gap-3">
        <View className="size-7 items-center justify-center rounded-full bg-primary">
          <Text className="text-body-xs font-inter-semibold text-primary-foreground">{n}</Text>
        </View>
        <Text className="flex-1 text-body-lg font-inter-semibold text-foreground">{title}</Text>
        {badge}
      </View>
      {children}
    </View>
  );
}

function Stepper({ value, onMinus, onPlus }: { value: number; onMinus: () => void; onPlus: () => void }) {
  return (
    <View className="flex-row items-center gap-3">
      <Pressable onPress={onMinus} hitSlop={6} className="size-10 items-center justify-center rounded-full bg-secondary active:opacity-70" accessibilityLabel="Menos">
        <Ionicons name="remove" size={20} color="#090909" />
      </Pressable>
      <Text className="min-w-6 text-center text-h4 font-inter-semibold text-foreground">{value}</Text>
      <Pressable onPress={onPlus} hitSlop={6} className="size-10 items-center justify-center rounded-full bg-primary active:opacity-80" accessibilityLabel="Más">
        <Ionicons name="add" size={20} color="#fff" />
      </Pressable>
    </View>
  );
}

/** Desglose del cambio: cada cifra en su renglón y el resultado (devolver o cobrar) resaltado con color. */
function Settlement({ returned, taken, method }: { returned: number; taken: number; method: Method }) {
  const diff = taken - returned;
  const credit = Math.min(returned, taken); // el valor devuelto paga el producto nuevo
  const cheaper = diff < 0;
  const where = `al cliente en ${PAYMENT_METHOD_LABELS[method].toLowerCase()}`;
  return (
    <View className="gap-3 rounded-3xl border border-border bg-card p-4">
      <Text className="text-body-lg font-inter-semibold text-foreground">Resumen del cambio</Text>
      <View className="rounded-2xl bg-secondary px-3">
        <Row label="Lo que regresa" value={formatCents(returned)} tone="neutral" />
        <Row label="Producto nuevo" value={formatCents(taken)} tone="purple" divider />
        <Row label="Crédito aplicado" value={formatCents(credit)} tone="success" divider />
      </View>
      <View className={cn('items-center gap-1.5 rounded-2xl p-4', cheaper ? 'bg-emerald-50' : diff > 0 ? 'bg-amber-50' : 'bg-secondary')}>
        {diff === 0 ? (
          <>
            <Badge label="Mismo valor" />
            <Text className="text-body-md font-inter-semibold text-foreground">Sin diferencia</Text>
          </>
        ) : (
          <>
            <Badge label={cheaper ? 'Producto nuevo más barato' : 'Producto nuevo cuesta más'} tone={cheaper ? 'success' : 'warning'} />
            <Text className={cn('text-h2 font-inter-semibold', cheaper ? 'text-emerald-700' : 'text-amber-700')}>
              {cheaper ? 'Devolver' : 'Cobrar'} {formatCents(Math.abs(diff))}
            </Text>
            <Text className="text-body-sm text-muted-foreground">{where}</Text>
          </>
        )}
      </View>
      <Text className="text-center text-body-xs text-muted-foreground">Cifras estimadas; el servidor confirma el monto exacto.</Text>
    </View>
  );
}

function Row({ label, value, tone, divider }: { label: string; value: string; tone: 'neutral' | 'purple' | 'success'; divider?: boolean }) {
  const dot = tone === 'purple' ? 'bg-violet-500' : tone === 'success' ? 'bg-emerald-500' : 'bg-muted-foreground';
  return (
    <View className={cn('flex-row items-center gap-2 py-3', divider && 'border-t border-border')}>
      <View className={cn('size-2.5 rounded-full', dot)} />
      <Text className="flex-1 text-body-sm text-muted-foreground">{label}</Text>
      <Text className="text-body-md font-inter-semibold text-foreground">{value}</Text>
    </View>
  );
}
