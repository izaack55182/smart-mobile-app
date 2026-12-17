import { ClosedCashNotice } from './closed-cash-notice';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/components/ui/product-image';
import { BarcodeScanner } from '@/components/ui/barcode-scanner';
import { EmptyState } from '@/components/ui/state-view';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { useOnline } from '@/hooks/use-online';
import { useSession } from '@/features/auth/session';
import { useDebounced } from '@/hooks/use-debounced';
import { formatCents } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ScreenHeader } from '@/routes/layout/components/screen-header';
import { findLocalByCode } from '@/features/catalog/db/catalog-store';
import { useCatalog } from '@/features/catalog/hooks/use-catalog';
import { useCatalogSyncState } from '@/features/catalog/sync/sync-state';
import type { CatalogItem } from '@/features/catalog/types';
import { useCart, type CartLine } from '../hooks/use-cart';
import { useOutbox } from '../hooks/use-outbox';
import { enqueueSale, getOutboxSale } from '../outbox/outbox-store';
import { syncOutbox } from '../outbox/outbox-sync';
import { CheckoutDrawer, type CheckoutResult } from './checkout-drawer';
import { SaleSuccessDrawer, type SaleSuccess } from './sale-success-drawer';

const SAME_CODE_COOLDOWN_MS = 1200;

export function SellScreen() {
  const feedback = useFeedback();
  const { user } = useSession();
  const cart = useCart();
  const outbox = useOutbox();
  const online = useOnline();
  const { lastSyncAt } = useCatalogSyncState();
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim(), 250);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [success, setSuccess] = useState<SaleSuccess | null>(null);
  const last = useRef({ code: '', at: 0 });

  const results = useCatalog({ search: term, sellable: true });
  const found = term ? (results.data?.pages.flatMap((p) => p.items) ?? []).slice(0, 8) : [];

  const addItem = useCallback(
    (item: CatalogItem) => {
      Vibration.vibrate(30);
      cart.add(item);
    },
    [cart],
  );

  const onScan = async (raw: string) => {
    const code = raw.trim();
    const now = Date.now();
    if (!code || (last.current.code === code && now - last.current.at < SAME_CODE_COOLDOWN_MS)) return;
    last.current = { code, at: now };
    const item = await findLocalByCode(code);
    if (!item || item.productStatus !== 'active' || item.status !== 'active') {
      Vibration.vibrate([0, 80, 60, 80]);
      setScanMsg(item ? `${item.productName} no está disponible para venta.` : `El código ${code} no está en el catálogo.`);
      return;
    }
    setScanMsg(null);
    addItem(item);
  };

  const confirmSale = async (r: CheckoutResult) => {
    const clientEventId = Crypto.randomUUID();
    // Una sola línea por variante, con el precio que se mostró al cobrar.
    const occurredAt = new Date().toISOString();
    const pieces = cart.pieces;
    const items = cart.lines.map((l) => ({ productVariantId: l.variantId, quantity: l.quantity, unitPriceCents: l.unitPriceCents }));
    try {
      await enqueueSale({
        clientEventId,
        occurredAt,
        payload: { items, payments: r.payments, discountCents: r.discountCents, notes: r.notes },
        summary: cart.lines.map((l) => ({ name: l.variantName ? `${l.name} · ${l.variantName}` : l.name, quantity: l.quantity, unitPriceCents: l.unitPriceCents })),
        totalCents: r.totalCents,
        changeCents: r.changeCents,
      });
    } catch {
      feedback.error({ title: 'No se pudo guardar la venta', description: 'Intenta de nuevo. Si persiste, reinicia la app.' });
      throw new Error('enqueue_failed');
    }
    cart.clear();
    setSearch('');
    setCheckout(false);

    const outcome = await syncOutbox();
    const sale = await getOutboxSale(clientEventId);
    const receipt = {
      totalCents: r.totalCents,
      receivedCents: r.totalCents + r.changeCents,
      changeCents: r.changeCents,
      occurredAt,
      sellerName: user?.name ?? null,
      pieces,
      methods: [...new Set(r.payments.map((p) => p.method))],
    };

    if (sale?.status === 'rejected') {
      feedback.error({ title: 'Venta rechazada', description: `${sale.errorMessage ?? 'El servidor no aceptó la venta.'} Revísala en ventas pendientes.`, actions: [{ label: 'Ver pendientes', onPress: () => router.push('/pending-sales') }] });
    } else if (sale?.status === 'pending' || outcome.offline) {
      setSuccess({ ...receipt, folio: null });
    } else {
      setSuccess({ ...receipt, folio: sale?.folio ?? 'registrada' });
    }
  };

  const hasPending = outbox.pending.length + outbox.rejected.length > 0;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="gap-3 px-5 pb-3 pt-2">
        <ScreenHeader title="Vender" right={hasPending ? (
            <Pressable
              onPress={() => router.push('/pending-sales')}
              className={cn('flex-row items-center gap-1.5 rounded-full px-3 py-1.5', outbox.rejected.length ? 'bg-destructive/10' : 'bg-amber-100')}
              accessibilityRole="button"
            >
              <Ionicons name={outbox.rejected.length ? 'alert-circle' : 'cloud-upload-outline'} size={16} color={outbox.rejected.length ? '#f20024' : '#b45309'} />
              <Text className={cn('text-body-xs font-inter-semibold', outbox.rejected.length ? 'text-destructive' : 'text-amber-700')}>
                {outbox.pending.length + outbox.rejected.length} en espera
              </Text>
            </Pressable>
          ) : null} />
        <ClosedCashNotice />
        {!online ? (
          <View className="flex-row items-center gap-2 rounded-2xl bg-amber-100 px-3 py-2">
            <Ionicons name="cloud-offline-outline" size={18} color="#b45309" />
            <Text className="flex-1 text-body-xs font-inter-medium text-amber-700">
              Sin conexión. Puedes seguir vendiendo: las ventas quedan en espera y se envían solas al reconectarte.
            </Text>
          </View>
        ) : null}
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Input value={search} onChangeText={setSearch} placeholder="Buscar producto, SKU o código" returnKeyType="search" autoCorrect={false} />
          </View>
          <Pressable
            onPress={() => {
              setScanning((v) => !v);
              setScanMsg(null);
            }}
            accessibilityRole="button"
            accessibilityLabel={scanning ? 'Cerrar escáner' : 'Escanear código'}
            className={cn('size-14 items-center justify-center rounded-full', scanning ? 'bg-primary' : 'bg-secondary')}
          >
            <Ionicons name={scanning ? 'close' : 'barcode-outline'} size={24} color={scanning ? '#fff' : '#090909'} />
          </Pressable>
        </View>

        {scanning ? (
          <View className="gap-2">
            <BarcodeScanner onScan={(c) => void onScan(c)} className="h-48" />
            {scanMsg ? <Text className="text-center text-body-sm text-destructive">{scanMsg}</Text> : null}
          </View>
        ) : null}
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-2 px-5 pb-56" keyboardShouldPersistTaps="handled">
        {term ? (
          found.length ? (
            found.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  addItem(item);
                  setSearch('');
                }}
                className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3"
              >
                <ProductImage uri={item.imageUrl} size={48} />
                <View className="flex-1">
                  <Text className="text-body-md font-inter-semibold text-foreground" numberOfLines={1}>{item.productName}</Text>
                  <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>
                    {[item.variantName, item.sku].filter(Boolean).join(' · ')} · Stock {item.stockQuantity}
                  </Text>
                </View>
                <Text className="text-body-md font-inter-bold text-foreground">{formatCents(item.priceCents)}</Text>
                <Ionicons name="add-circle" size={26} color="#090909" />
              </Pressable>
            ))
          ) : (
            <Text className="mt-6 text-center text-body-sm text-muted-foreground">{results.isPending ? 'Buscando…' : 'Sin resultados.'}</Text>
          )
        ) : cart.lines.length ? (
          cart.lines.map((l) => <CartRow key={l.variantId} line={l} onChange={cart.change} onRemove={cart.remove} />)
        ) : (
          <View className="mt-10">
            <EmptyState title="Carrito vacío" description={lastSyncAt ? 'Busca un producto o escanea su código para agregarlo.' : 'Aún no hay catálogo descargado. Conéctate para sincronizar los productos.'} />
          </View>
        )}
      </ScrollView>

      {cart.lines.length ? (
        <View className="absolute inset-x-0 bottom-24 gap-2 border-t border-border bg-background px-5 pb-3 pt-3">
          <View className="flex-row items-center justify-between">
            <Pressable onPress={() => void feedback.confirm({ title: '¿Vaciar el carrito?', confirmLabel: 'Vaciar', destructive: true }).then((ok) => ok && cart.clear())} hitSlop={8}>
              <Text className="text-body-sm text-muted-foreground">Vaciar · {cart.pieces} pieza{cart.pieces === 1 ? '' : 's'}</Text>
            </Pressable>
            <Text className="text-h3 font-inter-bold text-foreground">{formatCents(cart.subtotalCents)}</Text>
          </View>
          <Button label="Cobrar" onPress={() => setCheckout(true)} />
        </View>
      ) : null}

      <SaleSuccessDrawer sale={success} onClose={() => setSuccess(null)} />
      <CheckoutDrawer open={checkout} onClose={() => setCheckout(false)} lines={cart.lines} subtotalCents={cart.subtotalCents} onConfirm={confirmSale} />
    </SafeAreaView>
  );
}

function CartRow({ line, onChange, onRemove }: { line: CartLine; onChange: (id: number, d: number) => void; onRemove: (id: number) => void }) {
  const over = line.quantity > line.stock;
  return (
    <View className="gap-2 rounded-2xl border border-border bg-card p-3">
      <View className="flex-row gap-3">
        <ProductImage uri={line.imageUrl} size={52} />
        <View className="flex-1">
          <Text className="text-body-md font-inter-semibold text-foreground" numberOfLines={2}>{line.name}</Text>
          <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>{[line.variantName, formatCents(line.unitPriceCents)].filter(Boolean).join(' · ')}</Text>
        </View>
        <Pressable onPress={() => onRemove(line.variantId)} hitSlop={8} accessibilityLabel="Quitar del carrito">
          <Ionicons name="trash-outline" size={20} color="#9ca3af" />
        </Pressable>
      </View>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-3">
          <Pressable onPress={() => onChange(line.variantId, -1)} className="size-9 items-center justify-center rounded-full bg-secondary" accessibilityLabel="Quitar una pieza">
            <Ionicons name="remove" size={18} color="#090909" />
          </Pressable>
          <Text className="min-w-6 text-center text-body-lg font-inter-bold text-foreground">{line.quantity}</Text>
          <Pressable onPress={() => onChange(line.variantId, 1)} className="size-9 items-center justify-center rounded-full bg-primary" accessibilityLabel="Agregar una pieza">
            <Ionicons name="add" size={18} color="#fff" />
          </Pressable>
        </View>
        <Text className="text-body-lg font-inter-bold text-foreground">{formatCents(line.unitPriceCents * line.quantity)}</Text>
      </View>
      {over ? <Text className="text-body-xs text-destructive">Solo hay {Math.max(line.stock, 0)} en existencia según el teléfono.</Text> : null}
    </View>
  );
}
