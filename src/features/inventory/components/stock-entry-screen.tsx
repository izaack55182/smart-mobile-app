import { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, usePreventRemove } from 'expo-router';
import { BarcodeScanner } from '@/components/ui/barcode-scanner';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/ui/product-image';
import { ProductRow } from '@/components/ui/product-row';
import { StatusButton } from '@/components/ui/status-button';
import { Text } from '@/components/ui/text';
import { ErrorList } from '@/components/form-field/error-list';
import { UnknownCodeCard } from '@/features/catalog/components/unknown-code-card';
import { findLocalByCode, searchLocalCatalog } from '@/features/catalog/db/catalog-store';
import { useCatalog } from '@/features/catalog/hooks/use-catalog';
import type { CatalogItem } from '@/features/catalog/types';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { useDebounced } from '@/hooks/use-debounced';
import { cn } from '@/lib/utils';
import { MANUAL_MOVEMENT_OPTIONS } from '../constants';
import { type EntryLine, useStockEntry } from '../hooks/use-stock-entry';

const MAX_RESULTS = 20;

function StepButton({ icon, onPress, label }: { icon: 'add' | 'remove'; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} className="size-9 items-center justify-center rounded-full bg-secondary active:opacity-70">
      <Ionicons name={icon} size={18} color="#090909" />
    </Pressable>
  );
}

function LineRow({ line, onChange, onRemove }: { line: EntryLine; onChange: (delta: number) => void; onRemove: () => void }) {
  return (
    <View className={cn('gap-2 rounded-2xl border bg-card p-3', line.status === 'error' ? 'border-destructive' : 'border-border')}>
      <View className="flex-row items-center gap-3">
        <ProductImage uri={line.imageUrl} size={52} />
        <View className="flex-1">
          <Text className="text-body-md font-inter-semibold text-foreground" numberOfLines={2}>{line.variantName || line.productName}</Text>
          <Text className="text-body-sm text-muted-foreground" numberOfLines={1}>{line.productName}</Text>
          <Text className="text-body-xs text-muted-foreground">Stock actual: {line.stockQuantity}{line.sku ? ` · ${line.sku}` : ''}</Text>
        </View>
        {line.status === 'ok' ? (
          <Ionicons name="checkmark-circle" size={26} color="#255c4b" />
        ) : (
          <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel="Quitar producto">
            <Ionicons name="trash-outline" size={20} color="#717171" />
          </Pressable>
        )}
      </View>
      {line.status !== 'ok' ? (
        <View className="flex-row items-center justify-end gap-4">
          <StepButton icon="remove" label="Quitar una pieza" onPress={() => onChange(-1)} />
          <Text className="min-w-8 text-center text-h4 font-inter-bold text-foreground">{line.quantity}</Text>
          <StepButton icon="add" label="Agregar una pieza" onPress={() => onChange(1)} />
        </View>
      ) : null}
      {line.error ? <Text className="text-body-xs text-destructive">{line.error}</Text> : null}
    </View>
  );
}

export function StockEntryScreen() {
  const entry = useStockEntry();
  const feedback = useFeedback();
  const { result, clearResult } = entry;

  // Resultado del envío: éxito total o parcial, en el drawer de feedback.
  useEffect(() => {
    if (!result) return;
    if (result.failed === 0) {
      feedback.success({
        title: 'Inventario actualizado',
        description: `${result.ok} ${result.ok === 1 ? 'producto registrado' : 'productos registrados'} correctamente.`,
      });
    } else {
      feedback.error({
        title: 'Algunos productos no se registraron',
        description: `${result.ok} registrados y ${result.failed} con error. Revisa los marcados en rojo y reintenta.`,
      });
    }
    clearResult();
  }, [result, clearResult, feedback]);
  // Salir con productos sin registrar pide confirmación (flecha, botón o gesto de atrás).
  const [leave, setLeave] = useState<(() => void) | null>(null);
  usePreventRemove(entry.pendingCount > 0 && !leave, ({ repeat }) => {
    void feedback
      .confirm({ title: '¿Salir sin registrar?', description: 'Se perderá la lista de productos.', confirmLabel: 'Salir', destructive: true })
      .then((ok) => ok && setLeave(() => repeat));
  });
  useEffect(() => {
    leave?.();
  }, [leave]);

  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim(), 250);
  const results = useCatalog({ search: term || undefined });
  const found = term && search.trim() ? (results.data?.pages.flatMap((p) => p.items) ?? []).slice(0, MAX_RESULTS) : [];

  const pick = (item: CatalogItem) => {
    entry.addItem(item);
    setSearch('');
    Keyboard.dismiss();
  };

  // Un código o SKU exacto se agrega directo; un nombre deja la lista para elegir el producto.
  const submitSearch = async () => {
    const value = search.trim();
    if (!value) return;
    if (!(await findLocalByCode(value)) && (await searchLocalCatalog({ search: value })).items.length) {
      Keyboard.dismiss();
      return;
    }
    setSearch('');
    void entry.addCode(value);
  };
  const totalPieces = entry.lines.reduce((n, l) => n + l.quantity, 0);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center gap-3 px-5 py-3">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/inventory'))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          className="size-10 items-center justify-center rounded-full bg-secondary"
        >
          <Ionicons name="chevron-back" size={22} color="#090909" />
        </Pressable>
        <Text className="text-h4 font-inter-bold text-foreground">Entrada de inventario</Text>
      </View>

      <KeyboardAvoidingView className="flex-1" behavior={'padding'}>
        <ScrollView contentContainerClassName="gap-4 px-5 pb-10" keyboardShouldPersistTaps="handled">
          <BarcodeScanner onScan={entry.addCode} paused={entry.looking || entry.submitting} />

          <View className="flex-row gap-2">
            <View className="flex-1">
              <Input
                className="h-12"
                placeholder="Nombre, SKU o código"
                value={search}
                onChangeText={setSearch}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={() => void submitSearch()}
              />
            </View>
            <Pressable
              onPress={() => void submitSearch()}
              disabled={!search.trim()}
              accessibilityRole="button"
              accessibilityLabel="Agregar producto"
              className={cn('size-12 items-center justify-center rounded-full bg-primary', !search.trim() && 'opacity-50')}
            >
              <Ionicons name="add" size={24} color="#fff" />
            </Pressable>
          </View>

          {term && search.trim() ? (
            found.length ? (
              <View className="gap-2">
                {found.map((item) => (
                  <ProductRow key={item.id} item={item} action="add" onPress={() => pick(item)} />
                ))}
              </View>
            ) : (
              <Text className="text-center text-body-sm text-muted-foreground">{results.isPending ? 'Buscando…' : 'Sin resultados.'}</Text>
            )
          ) : null}

          {entry.looking ? <Text className="text-center text-body-sm text-muted-foreground">Buscando producto…</Text> : null}
          {entry.message?.kind === 'error' ? <ErrorList errors={[entry.message.text]} /> : null}
          {entry.unknownCode ? <UnknownCodeCard code={entry.unknownCode} onAssigned={(c) => void entry.retryCode(c)} onDismiss={entry.clearUnknown} /> : null}

          <View className="gap-2">
            <Text className="text-body-sm font-inter-semibold text-muted-foreground">Tipo de movimiento</Text>
            <View className="flex-row flex-wrap gap-2">
              {MANUAL_MOVEMENT_OPTIONS.map((o) => (
                <Chip key={o.value} label={o.label} selected={entry.type === o.value} onPress={() => entry.setType(o.value)} />
              ))}
            </View>
          </View>

          {entry.lines.length ? (
            <View className="gap-3">
              <Text className="text-body-sm font-inter-semibold text-muted-foreground">
                Productos ({entry.lines.length} · {totalPieces} {totalPieces === 1 ? 'pieza' : 'piezas'})
              </Text>
              {entry.lines.map((l) => (
                <LineRow key={l.variantId} line={l} onChange={(d) => entry.change(l.variantId, d)} onRemove={() => entry.remove(l.variantId)} />
              ))}
            </View>
          ) : (
            <Text className="py-6 text-center text-body-md text-muted-foreground">Escanea un código de barras o busca el producto por nombre.</Text>
          )}

          <Input
            placeholder={entry.notesRequired ? 'Nota (obligatoria)' : 'Nota (opcional)'}
            value={entry.notes}
            onChangeText={entry.setNotes}
            invalid={entry.notesRequired && entry.lines.length > 0 && !entry.notes.trim()}
            maxLength={500}
          />

          <StatusButton
            label={entry.pendingCount ? `Registrar ${entry.pendingCount} ${entry.pendingCount === 1 ? 'producto' : 'productos'}` : 'Registrar'}
            onPress={() => void entry.submit()}
            disabled={!entry.canSubmit}
            status={entry.submitting ? 'pending' : 'idle'}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
