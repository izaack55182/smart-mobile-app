import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BarcodeScanner } from '@/components/ui/barcode-scanner';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { addVariantBarcode, removeVariantBarcode } from '../api/variants';
import { saveLocalVariant } from '../sync/save-local';
import { BARCODE_RE } from '../variant-form';
import type { CatalogItem } from '../types';

/**
 * Códigos de barras adicionales de la variante: el mismo producto con otro empaque o color. Cada cambio se guarda
 * en el servidor al momento (no espera al botón de guardar del formulario) y se refleja en el catálogo local.
 */
export function ExtraBarcodes({ item, online }: { item: CatalogItem; online: boolean }) {
  const feedback = useFeedback();
  const [codes, setCodes] = useState(item.barcodes ?? []);
  const [draft, setDraft] = useState('');
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const trimmed = draft.trim();
  const invalid = trimmed !== '' && !BARCODE_RE.test(trimmed);

  const apply = async (code: string, action: 'add' | 'remove') => {
    if (busy) return;
    setBusy(code);
    setNotice(null);
    try {
      const res = await (action === 'add' ? addVariantBarcode(item.id, code) : removeVariantBarcode(item.id, code));
      setCodes(res.barcodes);
      await saveLocalVariant({ ...item, barcode: res.barcode, barcodes: res.barcodes, updatedAt: new Date().toISOString() });
      setNotice(action === 'add' ? `Código ${code} agregado y guardado.` : `Código ${code} quitado y guardado.`);
      if (action === 'add') {
        setDraft('');
        setScanning(false);
      }
    } catch (e) {
      const text =
        e instanceof ApiError
          ? e.code === 'barcode_in_use'
            ? 'Ese código ya lo usa otro producto.'
            : e.code === 'network_error'
              ? 'Sin conexión. Intenta de nuevo.'
              : e.message
          : 'Ocurrió un error inesperado.';
      feedback.error({ title: action === 'add' ? 'No se pudo agregar el código' : 'No se pudo quitar el código', description: text, cause: e });
    } finally {
      setBusy(null);
    }
  };

  return (
    <View className="gap-2">
      <Text className="text-body-sm font-inter-medium text-foreground">Códigos adicionales</Text>
      <Text className="text-body-xs text-muted-foreground">Si este mismo producto trae otro código (otro empaque o color), agrégalo y al escanear cualquiera se vende esta variante. Estos cambios se guardan al momento, sin usar «Guardar cambios».</Text>
      {codes.map((c) => (
        <View key={c} className="flex-row items-center gap-3 rounded-2xl border border-border bg-card px-4 py-2.5">
          <Ionicons name="barcode-outline" size={18} color="#717171" />
          <Text className="flex-1 text-body-md text-foreground" selectable>{c}</Text>
          {busy === c ? (
            <ActivityIndicator size="small" />
          ) : (
            <Pressable onPress={() => void apply(c, 'remove')} disabled={!online || busy !== null} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Quitar ${c}`}>
              <Ionicons name="close-circle" size={22} color={online ? '#9ca3af' : '#d1d5db'} />
            </Pressable>
          )}
        </View>
      ))}
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Input value={draft} onChangeText={setDraft} autoCapitalize="none" autoCorrect={false} invalid={invalid} placeholder="Agregar otro código" />
        </View>
        <Pressable
          onPress={() => setScanning((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel="Escanear código adicional"
          className={cn('size-14 items-center justify-center rounded-full', scanning ? 'bg-foreground' : 'bg-primary')}
        >
          <Ionicons name={scanning ? 'close' : 'barcode-outline'} size={22} color="#fff" />
        </Pressable>
        <Pressable
          onPress={() => void apply(trimmed, 'add')}
          disabled={!online || busy !== null || !trimmed || invalid}
          accessibilityRole="button"
          accessibilityLabel="Agregar código"
          className={cn('size-14 items-center justify-center rounded-full bg-secondary', (!online || !trimmed || invalid) && 'opacity-50')}
        >
          {busy === trimmed ? <ActivityIndicator size="small" /> : <Ionicons name="add" size={24} color="#090909" />}
        </Pressable>
      </View>
      {notice ? (
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="checkmark-circle" size={16} color="#059669" />
          <Text className="flex-1 text-body-xs text-emerald-700">{notice}</Text>
        </View>
      ) : null}
      {invalid ? <Text className="text-body-xs text-destructive">4–64 caracteres: letras, números, punto, guion y guion bajo.</Text> : null}
      {!online ? <Text className="text-body-xs text-amber-700">Necesitas conexión para cambiar los códigos.</Text> : null}
      {scanning ? (
        <BarcodeScanner
          className="h-44"
          onScan={(c) => {
            setScanning(false);
            void apply(c.trim(), 'add');
          }}
        />
      ) : null}
    </View>
  );
}
