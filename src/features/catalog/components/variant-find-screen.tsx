import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Badge } from '@/components/ui/badge';
import { BarcodeScanner } from '@/components/ui/barcode-scanner';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/ui/product-image';
import { Text } from '@/components/ui/text';
import { useDebounced } from '@/hooks/use-debounced';
import { formatCents } from '@/lib/format';
import { cn } from '@/lib/utils';
import { findLocalByCode } from '../db/catalog-store';
import { useCatalog } from '../hooks/use-catalog';
import { UnknownCodeCard } from './unknown-code-card';
import type { CatalogItem } from '../types';

const MAX_RESULTS = 20;
const SAME_CODE_COOLDOWN_MS = 1200;

/** Elegir la variante a editar: se busca por nombre o se escanea su código; al tocarla abre su edición. */
export function VariantFindScreen() {
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim(), 250);
  const [scanning, setScanning] = useState(false);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const last = useRef({ code: '', at: 0 });

  const results = useCatalog({ search: term || undefined });
  const found = term ? (results.data?.pages.flatMap((p) => p.items) ?? []).slice(0, MAX_RESULTS) : [];

  const open = (item: CatalogItem) => router.push(`/variant/${item.id}`);

  const onScan = async (raw: string) => {
    const code = raw.trim();
    const now = Date.now();
    if (!code || (last.current.code === code && now - last.current.at < SAME_CODE_COOLDOWN_MS)) return;
    last.current = { code, at: now };
    const item = await findLocalByCode(code);
    if (!item) {
      Vibration.vibrate([0, 80, 60, 80]);
      setUnknownCode(code);
      return;
    }
    Vibration.vibrate(40);
    setUnknownCode(null);
    setScanning(false);
    open(item);
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="gap-3 px-5 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Volver"
            className="size-10 items-center justify-center rounded-full bg-secondary"
          >
            <Ionicons name="chevron-back" size={22} color="#090909" />
          </Pressable>
          <Text className="flex-1 text-h4 font-inter-bold text-foreground">¿Qué producto editar?</Text>
        </View>
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Input className="h-12" placeholder="Buscar producto o SKU" value={search} onChangeText={setSearch} autoCapitalize="none" autoCorrect={false} returnKeyType="search" />
          </View>
          <Pressable
            onPress={() => {
              setScanning((v) => !v);
              setUnknownCode(null);
            }}
            accessibilityRole="button"
            accessibilityLabel={scanning ? 'Cerrar escáner' : 'Escanear código'}
            className={cn('size-12 items-center justify-center rounded-full', scanning ? 'bg-foreground' : 'bg-primary')}
          >
            <Ionicons name={scanning ? 'close' : 'barcode-outline'} size={22} color="#fff" />
          </Pressable>
        </View>
        {scanning ? <BarcodeScanner onScan={(c) => void onScan(c)} className="h-44" /> : null}
        {unknownCode ? <UnknownCodeCard code={unknownCode} onDismiss={() => setUnknownCode(null)} onAssigned={(c) => void findLocalByCode(c).then((item) => item && open(item))} /> : null}
      </View>

      <ScrollView contentContainerClassName="gap-2 px-5 pb-10" keyboardShouldPersistTaps="handled">
        {!term ? (
          <View className="items-center gap-2 px-6 py-10">
            <Ionicons name="create-outline" size={44} color="#9ca3af" />
            <Text className="text-center text-body-sm text-muted-foreground">Escribe el nombre o escanea el código del producto que quieres editar.</Text>
          </View>
        ) : found.length ? (
          found.map((c) => (
            <Pressable key={c.id} onPress={() => open(c)} accessibilityRole="button" className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3 active:opacity-80">
              <ProductImage uri={c.imageUrl} size={48} />
              <View className="flex-1 gap-1">
                <Text className="text-body-md font-inter-bold text-foreground" numberOfLines={1}>{c.productName}</Text>
                <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>{[c.variantName, c.sku].filter(Boolean).join(' · ')}</Text>
                {c.status !== 'active' ? <Badge label={c.status === 'draft' ? 'Borrador' : 'Archivada'} tone="warning" /> : null}
              </View>
              <Text className="text-body-md font-inter-bold text-foreground">{formatCents(c.priceCents)}</Text>
              <Ionicons name="chevron-forward" size={18} color="#717171" />
            </Pressable>
          ))
        ) : results.isPending ? (
          <ActivityIndicator className="mt-10" />
        ) : (
          <Text className="mt-10 text-center text-body-sm text-muted-foreground">Sin resultados para “{term}”.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
