import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Drawer } from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { StatusButton } from '@/components/ui/status-button';
import { Text } from '@/components/ui/text';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { ApiError } from '@/lib/api';
import { formatCents } from '@/lib/format';
import { pesosToCents } from '@/lib/money';
import { addCashMovement, closeCash, openCash } from '../api';

export type CashMode = 'open' | 'in' | 'out' | 'close';

const errorText = (e: unknown) =>
  e instanceof ApiError ? (e.code === 'network_error' ? 'Sin conexión. Intenta de nuevo cuando tengas red.' : e.message) : 'Ocurrió un error inesperado.';

const META: Record<CashMode, { title: string; amountLabel: string; cta: string; icon: keyof typeof Ionicons.glyphMap; iconBg: string; iconColor: string }> = {
  open: { title: 'Abrir caja', amountLabel: 'Fondo inicial', cta: 'Abrir caja', icon: 'lock-open', iconBg: 'bg-emerald-100', iconColor: '#047857' },
  in: { title: 'Entrada de efectivo', amountLabel: 'Monto que entra', cta: 'Registrar entrada', icon: 'arrow-down-circle', iconBg: 'bg-blue-100', iconColor: '#1d4ed8' },
  out: { title: 'Retiro de efectivo', amountLabel: 'Monto que sale', cta: 'Registrar retiro', icon: 'arrow-up-circle', iconBg: 'bg-amber-100', iconColor: '#b45309' },
  close: { title: 'Corte de caja', amountLabel: 'Efectivo contado', cta: 'Cerrar caja', icon: 'lock-closed', iconBg: 'bg-red-100', iconColor: '#b91c1c' },
};

const QUICK_REASONS: Partial<Record<CashMode, string[]>> = {
  in: ['Cambio para caja', 'Aporte del dueño'],
  out: ['Pago a proveedor', 'Gasto de la tienda', 'Retiro del dueño'],
};

/** Un solo drawer para abrir caja, entradas, retiros y corte. `expectedCents` es el efectivo esperado en caja. */
export function CashDrawer({ mode, onClose, expectedCents }: { mode: CashMode | null; onClose: () => void; expectedCents: number }) {
  // El contenido vive en un componente con `key` para limpiar el formulario cada vez que se abre.
  return (
    <Drawer open={mode !== null} onClose={onClose}>
      {mode ? <Form key={mode} mode={mode} onClose={onClose} expectedCents={expectedCents} /> : null}
    </Drawer>
  );
}

function Form({ mode, onClose, expectedCents }: { mode: CashMode; onClose: () => void; expectedCents: number }) {
  const feedback = useFeedback();
  const meta = META[mode];
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const cents = pesosToCents(amount.replace(/,/g, '.'));
  const hasAmount = amount.trim() !== '' && cents >= 0;
  const diff = mode === 'close' ? cents - expectedCents : 0;
  const needsText = mode === 'in' || mode === 'out' || (mode === 'close' && diff !== 0);
  const textOk = reason.trim().length >= 3;
  const overdraw = mode === 'out' && cents > expectedCents;
  const valid = hasAmount && (mode === 'open' || mode === 'close' ? true : cents > 0) && (!needsText || textOk) && !overdraw;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      if (mode === 'open') await openCash(cents);
      else if (mode === 'close') await closeCash({ countedCashCents: cents, notes: reason.trim() || undefined });
      else await addCashMovement({ type: mode, amountCents: cents, reason: reason.trim() });
      onClose();
      feedback.success({
        title: mode === 'open' ? 'Caja abierta' : mode === 'close' ? 'Caja cerrada' : mode === 'in' ? 'Entrada registrada' : 'Retiro registrado',
        description: mode === 'close' ? (diff === 0 ? 'La caja cuadra.' : `Diferencia ${diff > 0 ? '+' : '−'} ${formatCents(Math.abs(diff))}.`) : formatCents(cents),
      });
    } catch (e) {
      feedback.error({ title: 'No se pudo completar', description: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerClassName="gap-4">
        <View className="items-center gap-2">
          <View className={`size-14 items-center justify-center rounded-full ${meta.iconBg}`}>
            <Ionicons name={meta.icon} size={30} color={meta.iconColor} />
          </View>
          <Text className="text-h4 font-inter-bold text-foreground">{meta.title}</Text>
          {mode === 'open' ? <Text className="text-center text-body-xs text-muted-foreground">El fondo es solo el dinero para dar cambio: no cuentes lo cobrado hoy, eso se suma solo.</Text> : null}
          {mode === 'close' || mode === 'out' ? <Badge label={`Esperado en caja ${formatCents(expectedCents)}`} /> : null}
        </View>

        <View className="gap-2">
          <Text className="text-body-md font-inter-bold text-foreground">{meta.amountLabel}</Text>
          <Input value={amount} onChangeText={setAmount} placeholder="$0.00" keyboardType="decimal-pad" invalid={overdraw} autoFocus />
          {overdraw ? <Text className="text-body-xs text-destructive">Un retiro no puede superar el efectivo en caja ({formatCents(expectedCents)}).</Text> : null}
        </View>

        {mode === 'close' && hasAmount ? (
          <View className={`flex-row items-center justify-between rounded-2xl p-3 ${diff === 0 ? 'bg-emerald-100' : diff < 0 ? 'bg-red-100' : 'bg-amber-100'}`}>
            <Text className={`text-body-sm font-inter-semibold ${diff === 0 ? 'text-emerald-700' : diff < 0 ? 'text-red-700' : 'text-amber-700'}`}>
              {diff === 0 ? 'La caja cuadra' : diff < 0 ? 'Faltante' : 'Sobrante'}
            </Text>
            {diff !== 0 ? <Text className={`text-body-md font-inter-bold ${diff < 0 ? 'text-red-700' : 'text-amber-700'}`}>{formatCents(Math.abs(diff))}</Text> : null}
          </View>
        ) : null}

        {needsText ? (
          <View className="gap-2">
            <Text className="text-body-md font-inter-bold text-foreground">{mode === 'close' ? 'Notas (obligatorio por la diferencia)' : 'Motivo'}</Text>
            {QUICK_REASONS[mode] ? (
              <View className="flex-row flex-wrap gap-2">
                {QUICK_REASONS[mode]?.map((r) => (
                  <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
                ))}
              </View>
            ) : null}
            <Input
              value={reason}
              onChangeText={setReason}
              placeholder={mode === 'close' ? 'Explica la diferencia' : 'O escribe el motivo'}
              maxLength={255}
              multiline
              textAlignVertical="top"
              invalid={reason.length > 0 && !textOk}
              className="h-24 rounded-3xl"
            />
          </View>
        ) : null}

        <View className="gap-2">
          <StatusButton label={meta.cta} variant={mode === 'close' ? 'destructive' : 'primary'} status={busy ? 'pending' : 'idle'} disabled={!valid} onPress={() => void submit()} />
          <Button label="Volver" variant="outline" disabled={busy} onPress={onClose} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
