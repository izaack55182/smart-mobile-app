import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { BarcodeScanner } from '@/components/ui/barcode-scanner';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { StatusButton } from '@/components/ui/status-button';
import { Text } from '@/components/ui/text';
import { PaginatedList } from '@/components/ui/paginated-list';
import { ProductImage } from '@/components/ui/product-image';
import { ErrorList } from '@/components/form-field/error-list';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { PERMISSIONS } from '@/constants/permissions';
import { useSession } from '@/features/auth/session';
import { useDebounced } from '@/hooks/use-debounced';
import { ApiError } from '@/lib/api';
import { usePaginated } from '@/lib/pagination';
import { pesosToCents } from '@/lib/money';
import { cn } from '@/lib/utils';
import { createVariant, fetchBaseProducts, fetchCategories, uploadPhoto, type LocalPhoto } from '../api/variants';
import { refreshCatalog } from '../sync/refresh-catalog';
import { saveLocalVariant } from '../sync/save-local';
import { BARCODE_RE, describeVariantError } from '../variant-form';
import { PhotoField } from './photo-field';
import type { BaseProduct } from '../types';

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel="Volver" className="size-10 items-center justify-center rounded-full bg-secondary">
      <Ionicons name="chevron-back" size={22} color="#090909" />
    </Pressable>
  );
}

export function NewVariantScreen() {
  const feedback = useFeedback();
  const { can } = useSession();
  // Subir foto exige `file.manage`; sin él la variante se crea sin imagen.
  const canUpload = can(PERMISSIONS.fileManage);
  // Si llega de un código escaneado que no existe, viene ya prellenado.
  const params = useLocalSearchParams<{ barcode?: string }>();
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search.trim());
  const [product, setProduct] = useState<BaseProduct | null>(null);

  const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
  // Todos los productos base de la categoría/búsqueda, de 50 en 50 al hacer scroll.
  const products = usePaginated(['base-products', categoryId, debounced], (cursor) => fetchBaseProducts({ categoryId, search: debounced || undefined }, cursor));

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState(typeof params.barcode === 'string' ? params.barcode : '');
  const [photo, setPhoto] = useState<LocalPhoto | null>(null);
  // URL ya subida: si el alta falla después de subir la foto, el reintento no la sube otra vez.
  const [uploadedUrl, setUploadedUrl] = useState<string | undefined>();
  const [stock, setStock] = useState('');
  const [model, setModel] = useState('');
  const [type, setType] = useState('');
  const [scanning, setScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  // Misma clave en reintentos tras un fallo de red; se descarta si cambia el formulario o hay un rechazo.
  const [key, setKey] = useState<string | undefined>();
  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setKey(undefined);
  };

  // El formulario es un paso de esta misma pantalla: "atrás" del teléfono (botón o gesto) debe
  // volver a la lista de productos, no cerrar la pantalla.
  usePreventRemove(!!product && !saved, () => setProduct(null));
  // Ya guardado, se cierra la pantalla (después de soltar el bloqueo de arriba).
  useEffect(() => {
    if (saved) router.back();
  }, [saved]);

  const pickPhoto = (p: LocalPhoto) => {
    setPhoto(p);
    setUploadedUrl(undefined);
    setKey(undefined);
  };
  const removePhoto = () => {
    setPhoto(null);
    setUploadedUrl(undefined);
    setKey(undefined);
  };

  const priceCents = pesosToCents(price);
  const barcodeInvalid = barcode.trim() !== '' && !BARCODE_RE.test(barcode.trim());
  const canSubmit = !!product && name.trim().length > 0 && priceCents > 0 && !barcodeInvalid && !submitting;

  const submit = async () => {
    if (!product || !canSubmit) return;
    setSubmitting(true);
    setErrors([]);
    const idem = key ?? Crypto.randomUUID();
    setKey(idem);
    try {
      let imageUrl = uploadedUrl;
      if (photo && !imageUrl) {
        imageUrl = await uploadPhoto(photo);
        setUploadedUrl(imageUrl);
      }
      const created = await createVariant(
        product.id,
        {
          name: name.trim(),
          priceCents,
          sku: sku.trim() || undefined,
          barcode: barcode.trim() || undefined,
          stockQuantity: stock.trim() ? Math.max(0, Math.floor(Number(stock)) || 0) : undefined,
          compatibleModel: model.trim() || undefined,
          variantType: type.trim() || undefined,
          imageUrl,
        },
        idem,
      );
      await saveLocalVariant({
        id: created.id,
        productId: product.id,
        productName: product.name,
        brand: product.brand,
        categoryId: product.categoryId,
        categoryName: product.categoryName,
        variantName: created.name,
        sku: created.sku,
        barcode: created.barcode,
        barcodes: [],
        attributes: created.attributes ?? null,
        priceCents: created.priceCents,
        compareAtPriceCents: created.compareAtPriceCents ?? null,
        stockQuantity: created.stockQuantity,
        imageUrl: created.imageUrl ?? product.imageUrl,
        status: created.status,
        productStatus: product.status,
        updatedAt: new Date().toISOString(),
      });
      void refreshCatalog();
      feedback.success({ title: 'Producto registrado', description: `${product.name} · ${created.name}` });
      setSaved(true);
    } catch (e) {
      setErrors(describeVariantError(e));
      // Rechazo del servidor: la próxima vez es un intento nuevo. Fallo de red: se conserva la clave.
      if (!(e instanceof ApiError && e.code === 'network_error')) setKey(undefined);
    } finally {
      setSubmitting(false);
    }
  };

  // Paso 2: datos de la variante.
  if (product) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <View className="flex-row items-center gap-3 px-5 py-3">
          <BackButton onPress={() => setProduct(null)} />
          <View className="flex-1">
            <Text className="text-h4 font-inter-bold text-foreground" numberOfLines={1}>Nuevo producto</Text>
            <Text className="text-body-sm text-muted-foreground" numberOfLines={1}>{product.categoryName} · {product.name}</Text>
          </View>
        </View>
        <KeyboardAvoidingView className="flex-1" behavior={'padding'}>
          <ScrollView contentContainerClassName="gap-3 px-5 pb-10" keyboardShouldPersistTaps="handled">
            {canUpload ? <PhotoField uri={photo?.uri ?? null} onPick={pickPhoto} onRemove={removePhoto} disabled={submitting} /> : null}
            <Input placeholder="Nombre del producto *" value={name} onChangeText={edit(setName)} maxLength={120} />
            <Input placeholder="Precio (MXN) *" value={price} onChangeText={edit(setPrice)} keyboardType="decimal-pad" />
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Input placeholder="Código de barras" value={barcode} onChangeText={edit(setBarcode)} autoCapitalize="none" autoCorrect={false} invalid={barcodeInvalid} />
              </View>
              <Pressable
                onPress={() => setScanning((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel="Escanear código"
                className={cn('size-14 items-center justify-center rounded-full', scanning ? 'bg-foreground' : 'bg-primary')}
              >
                <Ionicons name={scanning ? 'close' : 'barcode-outline'} size={22} color="#fff" />
              </Pressable>
            </View>
            {barcodeInvalid ? <ErrorList errors={['4–64 caracteres: letras, números, punto, guion y guion bajo.']} /> : null}
            {scanning ? (
              <BarcodeScanner
                className="h-44"
                onScan={(c) => {
                  edit(setBarcode)(c.trim());
                  setScanning(false);
                }}
              />
            ) : null}
            <Input placeholder="SKU" value={sku} onChangeText={edit(setSku)} autoCapitalize="characters" autoCorrect={false} />
            <Input placeholder="Stock inicial (opcional)" value={stock} onChangeText={edit(setStock)} keyboardType="number-pad" />
            <Input placeholder="Modelo compatible (opcional)" value={model} onChangeText={edit(setModel)} />
            <Input placeholder="Tipo (opcional)" value={type} onChangeText={edit(setType)} />
            <ErrorList errors={errors} />
            <StatusButton label="Registrar producto" onPress={() => void submit()} disabled={!canSubmit} status={submitting ? 'pending' : 'idle'} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Paso 1: tipo de producto (categoría) y producto base.
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="gap-3 px-5 py-3">
        <View className="flex-row items-center gap-3">
          <BackButton onPress={() => (router.canGoBack() ? router.back() : router.replace('/catalog'))} />
          <Text className="text-h4 font-inter-bold text-foreground">¿Qué tipo de producto?</Text>
        </View>
        {typeof params.barcode === 'string' && params.barcode ? (
          <Text className="text-body-sm text-muted-foreground">Código a registrar: <Text className="font-inter-semibold text-foreground">{params.barcode}</Text></Text>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          <Chip label="Todos" selected={categoryId === undefined} onPress={() => setCategoryId(undefined)} />
          {categories.data?.map((c) => (
            <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
          ))}
        </ScrollView>
        <Input className="h-12" placeholder="Buscar tipo de producto" value={search} onChangeText={setSearch} autoCapitalize="none" autoCorrect={false} />
      </View>
      <PaginatedList
        query={products}
        keyExtractor={(p) => String(p.id)}
        emptyTitle="Sin tipos de producto"
        emptyDescription="No hay tipos de producto en esta categoría. Se crean desde la web."
        renderItem={(p) => (
          <Pressable onPress={() => setProduct(p)} accessibilityRole="button" className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3 active:opacity-80">
            <ProductImage uri={p.imageUrl} size={64} />
            <View className="flex-1">
              <Text className="text-body-md font-inter-semibold text-foreground" numberOfLines={2}>{p.name}</Text>
              <Text className="text-body-xs text-muted-foreground">{p.categoryName} · {p.variantsCount} {p.variantsCount === 1 ? 'producto' : 'productos'}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#717171" />
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
