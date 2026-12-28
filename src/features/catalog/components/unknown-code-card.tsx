import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/ui/product-image';
import { Text } from '@/components/ui/text';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { PERMISSIONS } from '@/constants/permissions';
import { useSession } from '@/features/auth/session';
import { useDebounced } from '@/hooks/use-debounced';
import { useOnline } from '@/hooks/use-online';
import { ApiError } from '@/lib/api';
import { formatCents } from '@/lib/format';
import { addVariantBarcode, setVariantBarcode } from '../api/variants';
import { useCatalog } from '../hooks/use-catalog';
import { refreshCatalog } from '../sync/refresh-catalog';
import type { CatalogItem } from '../types';

const MAX_RESULTS = 20;

/** Código escaneado que no está en el catálogo: se puede asignar a una variante existente o dar de alta una nueva. */
export function UnknownCodeCard({ code, onAssigned, onDismiss }: { code: string; onAssigned: (code: string) => void; onDismiss?: () => void }) {
  const { can } = useSession();
  const online = useOnline();
  const [pickerOpen, setPickerOpen] = useState(false);
  const canEdit = can(PERMISSIONS.productEdit) && can(PERMISSIONS.productView);

  return (
    <View className="gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-4">
      <View className="flex-row items-start gap-3">
        <View className="size-10 items-center justify-center rounded-full bg-amber-100">
          <Ionicons name="barcode-outline" size={22} color="#b45309" />
        </View>
        <View className="flex-1 gap-1">
          <Text className="text-body-md font-inter-bold text-foreground">Código sin producto</Text>
          <Badge label={code} tone="warning" />
          <Text className="text-body-sm text-muted-foreground">Este código no está en el catálogo.</Text>
        </View>
        {onDismiss ? (
          <Pressable onPress={onDismiss} hitSlop={8} accessibilityRole="button" accessibilityLabel="Descartar">
            <Ionicons name="close" size={20} color="#717171" />
          </Pressable>
        ) : null}
      </View>
      {canEdit ? (
        <View className="gap-2">
          {!online ? <Text className="text-body-xs text-amber-700">Necesitas conexión para esta acción.</Text> : null}
          <Button label="Asignar a un producto existente" variant="outline" disabled={!online} onPress={() => setPickerOpen(true)} />
          <Button label="Crear producto nuevo" disabled={!online} onPress={() => router.push({ pathname: '/variant-new', params: { barcode: code } })} />
        </View>
      ) : null}
      <AssignDrawer open={pickerOpen} onClose={() => setPickerOpen(false)} code={code} onAssigned={onAssigned} />
    </View>
  );
}

function AssignDrawer({ open, onClose, code, onAssigned }: { open: boolean; onClose: () => void; code: string; onAssigned: (code: string) => void }) {
  const feedback = useFeedback();
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim(), 250);
  const [busyId, setBusyId] = useState<number | null>(null);
  const results = useCatalog({ search: term || undefined });
  const items = term ? (results.data?.pages.flatMap((p) => p.items) ?? []).slice(0, MAX_RESULTS) : [];

  /** Guarda el código: como principal (reemplaza el actual) o como adicional (conserva los que ya tiene). */
  const save = async (item: CatalogItem, mode: 'replace' | 'extra') => {
    setBusyId(item.id);
    try {
      if (mode === 'extra') await addVariantBarcode(item.id, code);
      else await setVariantBarcode(item.id, code);
      await refreshCatalog().catch(() => {});
      setSearch('');
      onClose();
      feedback.success({ title: mode === 'extra' ? 'Código agregado' : 'Código asignado', description: `${item.productName} · ${item.variantName}` });
      onAssigned(code);
    } catch (e) {
      const text = e instanceof ApiError ? (e.code === 'barcode_in_use' ? 'Ese código ya lo usa otro producto.' : e.code === 'network_error' ? 'Sin conexión. Intenta de nuevo.' : e.message) : 'Ocurrió un error inesperado.';
      feedback.error({ title: 'No se pudo asignar', description: text, cause: e });
    } finally {
      setBusyId(null);
    }
  };

  const assign = async (item: CatalogItem) => {
    if (busyId !== null) return;
    const target = `${code} → ${item.productName} · ${item.variantName}`;
    // Sin código todavía: se asigna como su código principal. Con código: se elige entre sumar o reemplazar.
    if (!item.barcode) {
      const ok = await feedback.confirm({ title: '¿Asignar este código?', description: target, confirmLabel: 'Asignar', variant: 'info' });
      if (ok) await save(item, 'replace');
      return;
    }
    feedback.info({
      title: 'Esta variante ya tiene código',
      description: `${target}\nTiene el código ${item.barcode}${item.barcodes.length ? ` y ${item.barcodes.length} adicional${item.barcodes.length === 1 ? '' : 'es'}` : ''}.\n¿Es el mismo producto con otro empaque o color?`,
      actions: [
        { label: 'Agregar como adicional', onPress: () => void save(item, 'extra') },
        { label: 'Reemplazar el código actual', variant: 'outline', onPress: () => void save(item, 'replace') },
        { label: 'Cancelar', variant: 'outline' },
      ],
    });
  };

  return (
    <Drawer open={open} onClose={onClose} dismissible={busyId === null}>
      <View className="gap-3">
        <View className="items-center gap-1.5">
          <Text className="text-h4 font-inter-bold text-foreground">Asignar código</Text>
          <Badge label={code} tone="warning" />
        </View>
        <Input className="h-12" placeholder="Buscar producto" value={search} onChangeText={setSearch} autoCapitalize="none" autoCorrect={false} />
        <ScrollView className="max-h-80" keyboardShouldPersistTaps="handled">
          {!term ? <Text className="py-6 text-center text-body-sm text-muted-foreground">Escribe para buscar el producto al que pertenece este código.</Text> : null}
          {term && !items.length ? <Text className="py-6 text-center text-body-sm text-muted-foreground">Sin resultados.</Text> : null}
          {items.map((c) => (
            <Pressable key={c.id} onPress={() => void assign(c)} disabled={busyId !== null} className="flex-row items-center gap-3 border-b border-border py-3 active:opacity-70">
              <ProductImage uri={c.imageUrl} size={44} />
              <View className="flex-1 gap-1">
                <Text className="text-body-md font-inter-bold text-foreground" numberOfLines={1}>{c.productName}</Text>
                <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>{c.variantName} · {formatCents(c.priceCents)}</Text>
                {c.barcode ? <Badge label={`Ya tiene código ${c.barcode}${c.barcodes.length ? ` · +${c.barcodes.length}` : ''}`} tone="warning" /> : <Badge label="Sin código" tone="success" />}
              </View>
              {busyId === c.id ? <ActivityIndicator size="small" /> : <Ionicons name="add-circle" size={26} color="#255c4b" />}
            </Pressable>
          ))}
        </ScrollView>
        <Button label="Cancelar" variant="outline" disabled={busyId !== null} onPress={onClose} />
      </View>
    </Drawer>
  );
}
