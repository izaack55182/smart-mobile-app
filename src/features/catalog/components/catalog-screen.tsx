import { useCallback, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/ui/product-image';
import { BarcodeScanner } from '@/components/ui/barcode-scanner';
import { useDebounced } from '@/hooks/use-debounced';
import { useScanGuard } from '@/hooks/use-scan-guard';
import { formatCents } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ScreenHeader } from '@/routes/layout/components/screen-header';
import { findLocalByCode, findLocalById } from '../db/catalog-store';
import { ProductRow } from '@/components/ui/product-row';
import { UnknownCodeCard } from './unknown-code-card';
import { useCatalog } from '../hooks/use-catalog';
import { refreshCatalog } from '../sync/refresh-catalog';
import type { CatalogItem } from '../types';

const MAX_RESULTS = 10;
const MAX_RECENT = 6;

export function CatalogScreen() {
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim(), 250);
  const [scanning, setScanning] = useState(false);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [selected, setSelected] = useState<CatalogItem | null>(null);
  const [recent, setRecent] = useState<CatalogItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const scanGuard = useScanGuard();

  // Al volver de editar una variante, la tarjeta muestra los datos ya guardados.
  const selectedId = selected?.id;
  useFocusEffect(
    useCallback(() => {
      if (selectedId === undefined) return;
      void findLocalById(selectedId).then((fresh) => {
        if (!fresh) return;
        setSelected((cur) => (cur && cur.id === fresh.id ? fresh : cur));
      });
    }, [selectedId]),
  );

  const results = useCatalog({ search: term || undefined });
  const found = term ? (results.data?.pages.flatMap((p) => p.items) ?? []).slice(0, MAX_RESULTS) : [];

  const show = (item: CatalogItem) => {
    setSelected(item);
    setRecent((r) => [item, ...r.filter((x) => x.id !== item.id)].slice(0, MAX_RECENT));
  };

  const onScan = async (raw: string) => {
    const code = raw.trim();
    if (!code || !scanGuard.accept(code)) return;
    const item = await findLocalByCode(code);
    if (!item) {
      Vibration.vibrate([0, 80, 60, 80]);
      setSelected(null);
      setUnknownCode(code);
      return;
    }
    Vibration.vibrate(40);
    setUnknownCode(null);
    setSearch('');
    show(item);
  };

  /** Vuelve a la pantalla inicial: sin texto, sin precio abierto y sin aviso de código desconocido. */
  const clearSearch = () => {
    setSearch('');
    setSelected(null);
    setUnknownCode(null);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <KeyboardAvoidingView className="flex-1" behavior="padding">
      <View className="gap-3 px-5 pb-3 pt-2">
        <ScreenHeader title="Consultar precio" />
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Input
              value={search}
              onChangeText={(t) => {
                setSearch(t);
                if (t) setSelected(null);
              }}
              placeholder="Nombre, SKU o código de barras"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              className={search || selected ? 'pr-12' : undefined}
            />
            {search || selected ? (
              <Pressable
                onPress={clearSearch}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Limpiar búsqueda"
                className="absolute right-3 top-0 h-full justify-center"
              >
                <Ionicons name="close-circle" size={22} color="#717171" />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            onPress={() => {
              setScanning((v) => !v);
              setUnknownCode(null);
            }}
            accessibilityRole="button"
            accessibilityLabel={scanning ? 'Cerrar escáner' : 'Escanear producto'}
            className={cn('size-14 items-center justify-center rounded-full', scanning ? 'bg-primary' : 'bg-secondary')}
          >
            <Ionicons name={scanning ? 'close' : 'barcode-outline'} size={24} color={scanning ? '#fff' : '#090909'} />
          </Pressable>
        </View>
        {scanning ? <BarcodeScanner onScan={(c) => void onScan(c)} className="h-44" /> : null}
        {unknownCode ? (
          <UnknownCodeCard
            code={unknownCode}
            onDismiss={() => setUnknownCode(null)}
            onAssigned={(c) => {
              setUnknownCode(null);
              void findLocalByCode(c).then((item) => item && show(item));
            }}
          />
        ) : null}
      </View>

      <ScrollView
        contentContainerClassName="gap-3 px-5 pb-32"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              try {
                await refreshCatalog();
              } finally {
                setRefreshing(false);
              }
            }}
          />
        }
      >
        {term ? (
          found.length ? (
            found.map((item) => <ProductRow key={item.id} item={item} onPress={() => { show(item); setSearch(''); }} />)
          ) : results.isPending ? (
            <ActivityIndicator className="mt-10" />
          ) : (
            <Text className="mt-10 text-center text-body-sm text-muted-foreground">Sin resultados para “{term}”.</Text>
          )
        ) : selected ? (
          <PriceCard item={selected} />
        ) : (
          <View className="items-center gap-2 px-6 py-10">
            <Ionicons name="scan-outline" size={44} color="#9ca3af" />
            <Text className="text-body-lg font-inter-semibold text-foreground">Consulta un precio al instante</Text>
            <Text className="text-center text-body-sm text-muted-foreground">Escanea el código de barras o escribe el nombre del producto.</Text>
          </View>
        )}

        {!term && recent.length > (selected ? 1 : 0) ? (
          <View className="mt-2 gap-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-body-sm font-inter-medium text-muted-foreground">Consultados recientemente</Text>
              <Pressable
                onPress={() => {
                  setRecent([]);
                  setSelected(null);
                }}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Limpiar consultas recientes"
                className="flex-row items-center gap-1 rounded-full bg-secondary px-3 py-1"
              >
                <Ionicons name="trash-outline" size={14} color="#717171" />
                <Text className="text-body-xs font-inter-medium text-muted-foreground">Limpiar</Text>
              </Pressable>
            </View>
            {recent.filter((r) => r.id !== selected?.id).map((item) => (
              <ProductRow key={item.id} item={item} onPress={() => show(item)} />
            ))}
          </View>
        ) : null}

      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function PriceCard({ item }: { item: CatalogItem }) {
  const outOfStock = item.stockQuantity <= 0;
  const unavailable = item.productStatus !== 'active' || item.status !== 'active';
  // Producto, marca y categoría a veces se llaman igual: no se repiten.
  const context = [...new Set([item.variantName ? item.productName : null, item.brand, item.categoryName].filter(Boolean))].join(' · ');
  return (
    <View className="items-center gap-4 rounded-3xl border border-border bg-card p-5">
      <ProductImage uri={item.imageUrl} size={240} className="rounded-2xl" />
      <View className="items-center gap-1">
        <Text className="text-center text-h4 font-inter-bold text-foreground">{item.variantName || item.productName}</Text>
        <Text className="text-center text-body-sm text-muted-foreground">{context}</Text>
      </View>
      <View className="items-center">
        <Text className="text-[44px] font-inter-bold leading-[52px] text-foreground">{formatCents(item.priceCents)}</Text>
        {item.compareAtPriceCents ? <Text className="text-body-md text-muted-foreground line-through">{formatCents(item.compareAtPriceCents)}</Text> : null}
      </View>
      <View className={cn('rounded-full px-4 py-1.5', outOfStock ? 'bg-destructive/10' : 'bg-emerald-100')}>
        <Text className={cn('text-body-sm font-inter-semibold', outOfStock ? 'text-destructive' : 'text-emerald-700')}>
          {outOfStock ? 'Sin stock' : `${item.stockQuantity} en stock`}
        </Text>
      </View>
      {unavailable ? <Text className="text-body-xs font-inter-medium text-amber-700">No disponible para venta</Text> : null}
      <View className="w-full gap-2 border-t border-border pt-4">
        <DetailRow label="SKU" value={item.sku} />
        <DetailRow label="Código de barras" value={item.barcode} />
      </View>
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="text-body-sm text-muted-foreground">{label}</Text>
      <Text className="shrink text-body-sm font-inter-medium text-foreground" selectable>{value || '—'}</Text>
    </View>
  );
}
