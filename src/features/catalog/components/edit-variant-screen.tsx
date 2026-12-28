import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Field } from '@/components/form-field/field';
import { Badge } from '@/components/ui/badge';
import { BarcodeScanner } from '@/components/ui/barcode-scanner';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/state-view';
import { StatusButton } from '@/components/ui/status-button';
import { Text } from '@/components/ui/text';
import { ErrorList } from '@/components/form-field/error-list';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { PERMISSIONS } from '@/constants/permissions';
import { useSession } from '@/features/auth/session';
import { useOnline } from '@/hooks/use-online';
import { ApiError } from '@/lib/api';
import { centsToPesos, pesosToCents } from '@/lib/money';
import { cn } from '@/lib/utils';
import { updateVariant, uploadPhoto, type LocalPhoto } from '../api/variants';
import { findLocalById } from '../db/catalog-store';
import { refreshCatalog } from '../sync/refresh-catalog';
import { saveLocalVariant } from '../sync/save-local';
import { ExtraBarcodes } from './extra-barcodes';
import type { CatalogItem, UpdateVariantInput } from '../types';
import { BARCODE_RE, describeVariantError } from '../variant-form';
import { PhotoField } from './photo-field';

type Status = NonNullable<UpdateVariantInput['status']>;
const STATUS_OPTIONS: { value: Status; label: string; hint: string }[] = [
  { value: 'active', label: 'Activa', hint: 'Se puede vender' },
  { value: 'draft', label: 'Borrador', hint: 'No se vende todavía' },
  { value: 'archived', label: 'Archivada', hint: 'Fuera de uso' },
];

const attr = (item: CatalogItem, key: string) => {
  const v = item.attributes?.[key];
  return typeof v === 'string' ? v : '';
};

function BackButton() {
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/catalog'))}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Volver"
      className="size-10 items-center justify-center rounded-full bg-secondary"
    >
      <Ionicons name="chevron-back" size={22} color="#090909" />
    </Pressable>
  );
}

/** Editar una variante: se cargan sus datos y solo se envían los campos que cambiaron. */
export function EditVariantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { can } = useSession();
  const item = useQuery({ queryKey: ['catalog', 'item', Number(id)], queryFn: () => findLocalById(Number(id)) });
  const allowed = can(PERMISSIONS.productEdit);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center gap-3 px-5 py-3">
        <BackButton />
        <View className="flex-1">
          <Text className="text-body-xs text-muted-foreground">Editar producto</Text>
          <Text className="text-h4 font-inter-bold text-foreground" numberOfLines={1}>{item.data ? item.data.productName : '…'}</Text>
        </View>
      </View>
      {item.isPending ? (
        <ActivityIndicator className="mt-16" />
      ) : !allowed ? (
        <ErrorState error={new Error('No tienes permiso para editar productos.')} />
      ) : !item.data ? (
        <ErrorState error={new Error('No se encontró el producto en el catálogo local. Actualiza el catálogo e intenta de nuevo.')} />
      ) : (
        <EditForm item={item.data} />
      )}
    </SafeAreaView>
  );
}

function EditForm({ item }: { item: CatalogItem }) {
  const feedback = useFeedback();
  const online = useOnline();
  const { can } = useSession();
  const canUpload = can(PERMISSIONS.fileManage);

  const [name, setName] = useState(item.variantName);
  const [price, setPrice] = useState(centsToPesos(item.priceCents));
  const [compare, setCompare] = useState(item.compareAtPriceCents ? centsToPesos(item.compareAtPriceCents) : '');
  const [sku, setSku] = useState(item.sku ?? '');
  const [barcode, setBarcode] = useState(item.barcode ?? '');
  const [model, setModel] = useState(attr(item, 'compatibleModel'));
  const [type, setType] = useState(attr(item, 'variantType'));
  const [status, setStatus] = useState<Status>((item.status as Status) ?? 'active');
  const [photo, setPhoto] = useState<LocalPhoto | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  // URL ya subida: si el guardado falla después de subir la foto, el reintento no la sube otra vez.
  const [uploadedUrl, setUploadedUrl] = useState<string | undefined>();
  const [scanning, setScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const priceCents = pesosToCents(price);
  const compareCents = compare.trim() ? pesosToCents(compare) : null;
  const barcodeInvalid = barcode.trim() !== '' && !BARCODE_RE.test(barcode.trim());
  const shownPhoto = photo?.uri ?? (photoRemoved ? null : item.imageUrl);

  // Solo los campos que cambiaron; vaciar un campo opcional lo quita (null).
  const changes: UpdateVariantInput = {};
  if (name.trim() && name.trim() !== item.variantName) changes.name = name.trim();
  if (priceCents > 0 && priceCents !== item.priceCents) changes.priceCents = priceCents;
  if (compareCents !== item.compareAtPriceCents) changes.compareAtPriceCents = compareCents;
  if ((sku.trim() || null) !== (item.sku ?? null)) changes.sku = sku.trim() || null;
  if (!barcodeInvalid && (barcode.trim() || null) !== (item.barcode ?? null)) changes.barcode = barcode.trim() || null;
  if ((model.trim() || null) !== (attr(item, 'compatibleModel') || null)) changes.compatibleModel = model.trim() || null;
  if ((type.trim() || null) !== (attr(item, 'variantType') || null)) changes.variantType = type.trim() || null;
  if (status !== item.status) changes.status = status;
  const photoChanged = !!photo || photoRemoved;

  const valid = name.trim().length > 0 && priceCents > 0 && !barcodeInvalid;
  const canSubmit = valid && (Object.keys(changes).length > 0 || photoChanged) && online && !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setErrors([]);
    try {
      const body: UpdateVariantInput = { ...changes };
      if (photo) {
        let url = uploadedUrl;
        if (!url) {
          url = await uploadPhoto(photo);
          setUploadedUrl(url);
        }
        body.imageUrl = url;
      } else if (photoRemoved) {
        body.imageUrl = null;
      }
      const res = await updateVariant(item.id, body);
      // El cambio se ve al instante: se escribe en el catálogo local con la respuesta y luego se sincroniza en segundo plano.
      // Se parte de lo guardado ahora (no de `item`): los códigos adicionales se pueden haber cambiado mientras se editaba.
      const current = (await findLocalById(item.id)) ?? item;
      await saveLocalVariant({
        ...current,
        variantName: res.name,
        sku: res.sku,
        barcode: res.barcode,
        priceCents: res.priceCents,
        compareAtPriceCents: res.compareAtPriceCents ?? null,
        imageUrl: res.imageUrl,
        status: res.status,
        attributes: res.attributes ?? null,
        updatedAt: new Date().toISOString(),
      });
      void refreshCatalog();
      feedback.success({ title: 'Producto actualizado', description: `${item.productName} · ${body.name ?? item.variantName}` });
      router.back();
    } catch (e) {
      setErrors(describeVariantError(e));
      if (e instanceof ApiError && e.code === 'not_found') void refreshCatalog();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView className="flex-1" behavior={'padding'}>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-10" keyboardShouldPersistTaps="handled">
        <View className="flex-row flex-wrap items-center gap-2">
          <Badge label={item.categoryName} />
          <Badge label={`${item.stockQuantity} en stock`} tone={item.stockQuantity > 0 ? 'success' : 'danger'} icon="cube-outline" />
        </View>

        {canUpload ? (
          <PhotoField
            uri={shownPhoto}
            disabled={submitting}
            onPick={(p) => {
              setPhoto(p);
              setPhotoRemoved(false);
              setUploadedUrl(undefined);
            }}
            onRemove={() => {
              setPhoto(null);
              setUploadedUrl(undefined);
              setPhotoRemoved(true);
            }}
          />
        ) : null}

        <Field label="Nombre" required>
          <Input value={name} onChangeText={setName} maxLength={191} invalid={!name.trim()} />
        </Field>
        <View className="flex-row gap-3">
          <Field label="Precio (MXN)" required className="flex-1">
            <Input value={price} onChangeText={setPrice} keyboardType="decimal-pad" invalid={priceCents <= 0} />
          </Field>
          <Field label="Precio anterior" className="flex-1">
            <Input value={compare} onChangeText={setCompare} keyboardType="decimal-pad" placeholder="Opcional" />
          </Field>
        </View>

        <Field label="Código de barras">
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Input value={barcode} onChangeText={setBarcode} autoCapitalize="none" autoCorrect={false} invalid={barcodeInvalid} placeholder="Sin código" />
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
        </Field>
        {barcodeInvalid ? <ErrorList errors={['4–64 caracteres: letras, números, punto, guion y guion bajo.']} /> : null}
        {scanning ? (
          <BarcodeScanner
            className="h-44"
            onScan={(c) => {
              setBarcode(c.trim());
              setScanning(false);
            }}
          />
        ) : null}

        <ExtraBarcodes item={item} online={online} />

        <Field label="SKU">
          <Input value={sku} onChangeText={setSku} autoCapitalize="characters" autoCorrect={false} placeholder="Sin SKU" />
        </Field>
        <Field label="Modelo compatible">
          <Input value={model} onChangeText={setModel} placeholder="Opcional" />
        </Field>
        <Field label="Tipo">
          <Input value={type} onChangeText={setType} placeholder="Opcional" />
        </Field>
        <Field label="Estado">
          <Select value={status} options={STATUS_OPTIONS} onChange={setStatus} title="Estado del producto" icon="flag-outline" />
        </Field>

        <View className="flex-row items-start gap-2 rounded-2xl bg-secondary p-3">
          <Ionicons name="information-circle-outline" size={18} color="#717171" />
          <Text className="flex-1 text-body-xs text-muted-foreground">El stock no se edita aquí: se cambia con una entrada, ajuste o merma desde Inventario, para que quede en la bitácora.</Text>
        </View>

        {!online ? <Text className="text-center text-body-xs text-amber-700">Necesitas conexión para guardar.</Text> : null}
        <ErrorList errors={errors} />
        <StatusButton label="Guardar cambios" onPress={() => void submit()} disabled={!canSubmit} status={submitting ? 'pending' : 'idle'} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
