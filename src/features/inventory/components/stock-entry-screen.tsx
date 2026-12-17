import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { BarcodeScanner } from '@/components/ui/barcode-scanner';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/ui/product-image';
import { StatusButton } from '@/components/ui/status-button';
import { Text } from '@/components/ui/text';
import { ErrorList } from '@/components/form-field/error-list';
import { UnknownCodeCard } from '@/features/catalog/components/unknown-code-card';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { cn } from '@/lib/utils';
import { MANUAL_MOVEMENT_OPTIONS } from '../constants';
import { type EntryLine, useStockEntry } from '../hooks/use-stock-entry';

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
          <Text className="text-body-md font-inter-semibold text-foreground" numberOfLines={2}>{line.productName}</Text>
          <Text className="text-body-sm text-muted-foreground" numberOfLines={1}>{line.variantName}</Text>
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
  const [manual, setManual] = useState('');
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
        <Text className="text-h4 font-inter-bold text-foreground">Registro por escáner</Text>
      </View>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerClassName="gap-4 px-5 pb-10" keyboardShouldPersistTaps="handled">
          <BarcodeScanner onScan={entry.addCode} paused={entry.looking || entry.submitting} />

          <View className="flex-row gap-2">
            <View className="flex-1">
              <Input
                className="h-12"
                placeholder="O escribe el código / SKU"
                value={manual}
                onChangeText={setManual}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={() => {
                  void entry.addCode(manual);
                  setManual('');
                }}
              />
            </View>
            <Pressable
              onPress={() => {
                void entry.addCode(manual);
                setManual('');
              }}
              disabled={!manual.trim()}
              accessibilityRole="button"
              accessibilityLabel="Agregar código"
              className={cn('size-12 items-center justify-center rounded-full bg-primary', !manual.trim() && 'opacity-50')}
            >
              <Ionicons name="add" size={24} color="#fff" />
            </Pressable>
          </View>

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
                Escaneados ({entry.lines.length} · {totalPieces} {totalPieces === 1 ? 'pieza' : 'piezas'})
              </Text>
              {entry.lines.map((l) => (
                <LineRow key={l.variantId} line={l} onChange={(d) => entry.change(l.variantId, d)} onRemove={() => entry.remove(l.variantId)} />
              ))}
            </View>
          ) : (
            <Text className="py-6 text-center text-body-md text-muted-foreground">Apunta la cámara a un código de barras para empezar.</Text>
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
