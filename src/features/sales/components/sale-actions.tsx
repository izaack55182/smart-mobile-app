import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Drawer } from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { StatusButton } from '@/components/ui/status-button';
import { Text } from '@/components/ui/text';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { PERMISSIONS } from '@/constants/permissions';
import { useSession } from '@/features/auth/session';
import { useOnline } from '@/hooks/use-online';
import { ApiError } from '@/lib/api';
import { formatCents, todayKey } from '@/lib/format';
import { cancelSale, reviewSale } from '../api/sale-actions';
import type { SaleDetail } from '../types';

const RETURN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const errorText = (e: unknown) =>
  e instanceof ApiError ? (e.code === 'network_error' ? 'Sin conexión. Intenta de nuevo cuando tengas red.' : e.message) : 'Ocurrió un error inesperado.';

/** Qué se puede hacer con esta venta según el estado y los permisos reales del usuario. */
export function useSaleRules(data: SaleDetail) {
  const { can } = useSession();
  const [now] = useState(() => Date.now());
  const { sale, items, returns } = data;
  const completed = sale.status === 'completed';
  const created = new Date(sale.createdAt);
  const expired = now - created.getTime() > RETURN_WINDOW_MS;
  const hasReturnable = items.some((i) => i.quantity - i.returnedQuantity > 0);
  return {
    canCancel: can(PERMISSIONS.saleCancel) && completed && todayKey(created) === todayKey() && returns.length === 0,
    canReturn: can(PERMISSIONS.saleReturn) && completed && hasReturnable && (!expired || can(PERMISSIONS.saleReturnExpired)),
    canReview: can(PERMISSIONS.saleCancel) && sale.needsReview,
    returnBlockedByAge: can(PERMISSIONS.saleReturn) && completed && hasReturnable && expired && !can(PERMISSIONS.saleReturnExpired),
  };
}

/** Botones de cancelar / cambio de producto al pie del detalle. */
export function SaleActions({ data }: { data: SaleDetail }) {
  const rules = useSaleRules(data);
  const online = useOnline();
  const [cancelOpen, setCancelOpen] = useState(false);
  if (!rules.canCancel && !rules.canReturn && !rules.returnBlockedByAge) return null;

  return (
    <View className="gap-3 rounded-3xl border border-border bg-card p-4">
      <Text className="text-body-md font-inter-semibold text-foreground">Acciones</Text>
      {!online ? <Text className="text-body-xs text-amber-700">Necesitas conexión para esta acción.</Text> : null}
      {rules.canReturn ? <Button label="Hacer cambio de producto" variant="outline" disabled={!online} onPress={() => router.push(`/return/${data.sale.id}`)} /> : null}
      {rules.returnBlockedByAge ? <Text className="text-body-xs text-muted-foreground">Pasaron más de 7 días: el cambio de producto requiere un permiso especial.</Text> : null}
      {rules.canCancel ? <Button label="Cancelar venta" variant="destructive" disabled={!online} onPress={() => setCancelOpen(true)} /> : null}
      <CancelDrawer open={cancelOpen} onClose={() => setCancelOpen(false)} data={data} />
    </View>
  );
}

// Cancelar es para errores de captura o cobro. Si el cliente se llevó el producto y lo regresa, es un cambio de producto (con reembolso).
const QUICK_REASONS = ['Cobro duplicado', 'Error de captura', 'Producto equivocado'];

function CancelDrawer({ open, onClose, data }: { open: boolean; onClose: () => void; data: SaleDetail }) {
  const feedback = useFeedback();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const { sale, items } = data;
  const pieces = items.reduce((n, i) => n + i.quantity, 0);
  const valid = reason.trim().length >= 3;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      await cancelSale(sale.id, reason.trim());
      setReason('');
      onClose();
      feedback.success({ title: `Venta ${sale.folio} cancelada`, description: 'Las piezas regresaron al inventario.' });
    } catch (e) {
      feedback.error({ title: 'No se pudo cancelar', description: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer open={open} onClose={onClose} dismissible={!busy}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerClassName="gap-4">
          <View className="items-center gap-2">
            <View className="size-14 items-center justify-center rounded-full bg-red-100">
              <Ionicons name="close-circle" size={32} color="#b91c1c" />
            </View>
            <Text className="text-h4 font-inter-bold text-foreground">Cancelar venta {sale.folio}</Text>
            <View className="flex-row flex-wrap justify-center gap-2">
              <Badge label={`Total ${formatCents(sale.totalCents)}`} />
              <Badge label={`${pieces} ${pieces === 1 ? 'pieza' : 'piezas'}`} />
            </View>
          </View>

          <View className="gap-2.5 rounded-2xl bg-secondary p-3">
            <View className="flex-row items-center gap-2.5">
              <Badge label="Inventario" tone="success" icon="cube-outline" />
              <Text className="flex-1 text-body-sm text-foreground">Las piezas regresan al stock.</Text>
            </View>
            <View className="flex-row items-center gap-2.5">
              <Badge label="Importante" tone="danger" icon="alert-circle-outline" />
              <Text className="flex-1 text-body-sm text-foreground">No se puede deshacer.</Text>
            </View>
          </View>

          <View className="gap-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-body-md font-inter-bold text-foreground">Motivo</Text>
              <Text className="text-body-xs text-muted-foreground">{reason.length}/500</Text>
            </View>
            <View className="flex-row flex-wrap gap-2">
              {QUICK_REASONS.map((r) => (
                <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
              ))}
            </View>
            <Input
              value={reason}
              onChangeText={setReason}
              placeholder="O escribe el motivo"
              maxLength={500}
              multiline
              textAlignVertical="top"
              invalid={reason.length > 0 && !valid}
              className="h-24 rounded-3xl"
            />
            {reason.length > 0 && !valid ? <Text className="text-body-xs text-destructive">Escribe al menos 3 caracteres.</Text> : null}
          </View>

          <View className="gap-2">
            <StatusButton label="Cancelar venta" variant="destructive" status={busy ? 'pending' : 'idle'} disabled={!valid} onPress={() => void submit()} />
            <Button label="Volver" variant="outline" disabled={busy} onPress={onClose} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Drawer>
  );
}

/** Botón para dar por revisada una venta marcada `needsReview`. */
export function ReviewButton({ data }: { data: SaleDetail }) {
  const rules = useSaleRules(data);
  const feedback = useFeedback();
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  if (!rules.canReview) return null;

  return (
    <StatusButton
      label="Marcar como revisada"
      variant="outline"
      status={busy ? 'pending' : 'idle'}
      disabled={!online}
      onPress={async () => {
        setBusy(true);
        try {
          await reviewSale(data.sale.id);
        } catch (e) {
          feedback.error({ title: 'No se pudo marcar', description: errorText(e) });
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}
