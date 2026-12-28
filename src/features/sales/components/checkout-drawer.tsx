import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Drawer } from '@/components/ui/drawer';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { StatusButton } from '@/components/ui/status-button';
import { ProductImage } from '@/components/ui/product-image';
import { NumberInput } from '@/components/form-field/number';
import { formatCents } from '@/lib/format';
import { centsToPesos, pesosToCents } from '@/lib/money';
import { cn } from '@/lib/utils';
import { PAYMENT_METHOD_LABELS } from '../constants';
import { PAYMENT_ICONS } from '../colors';
import type { CartLine } from '../hooks/use-cart';
import type { SalePaymentMethod, SyncSalePayload } from '../types';

type IconName = ComponentProps<typeof Ionicons>['name'];
type Row = { id: number; method: SalePaymentMethod; amount: string };
export type CheckoutResult = Pick<SyncSalePayload, 'payments' | 'discountCents' | 'notes'> & { totalCents: number; changeCents: number };

const METHODS: SalePaymentMethod[] = ['cash', 'card', 'transfer'];
const QUICK_CASH = [50, 100, 200, 500];

type Props = {
  open: boolean;
  onClose: () => void;
  lines: CartLine[];
  subtotalCents: number;
  /** Debe lanzar si falla; el drawer solo se cierra cuando el padre lo decide. */
  onConfirm: (r: CheckoutResult) => Promise<void>;
};

export function CheckoutDrawer({ open, onClose, lines, subtotalCents, onConfirm }: Props) {
  const [rows, setRows] = useState<Row[]>([{ id: 1, method: 'cash', amount: '' }]);
  const [notes, setNotes] = useState('');
  const [discount, setDiscount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [nextId, setNextId] = useState(2);

  // El descuento nunca puede igualar o superar el subtotal (el servidor rechaza la venta si lo hace).
  const typedDiscountCents = pesosToCents(discount);
  const discountCents = Math.min(typedDiscountCents, Math.max(subtotalCents - 1, 0));
  const discountCapped = typedDiscountCents > discountCents;

  const calc = useMemo(() => {
    const totalCents = subtotalCents - discountCents;
    // El dinero recibido se captura siempre; no se rellena solo.
    const amounts = rows.map((r) => pesosToCents(r.amount));
    const paid = amounts.reduce((n, a) => n + a, 0);
    const cashPaid = rows.reduce((n, r, i) => (r.method === 'cash' ? n + amounts[i] : n), 0);
    const changeCents = Math.max(0, paid - totalCents);
    const missing = Math.max(0, totalCents - paid);
    const changeTooBig = changeCents > cashPaid; // el cambio solo sale del efectivo
    return { totalCents, amounts, paid, changeCents, missing, changeTooBig };
  }, [rows, subtotalCents, discountCents]);

  const valid = subtotalCents > 0 && calc.missing === 0 && !calc.changeTooBig && calc.paid > 0;

  const setRow = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  // Lo que aún falta por cobrar sin contar la fila indicada (para los atajos "Exacto").
  const remainingFor = (id: number) => Math.max(0, calc.totalCents - rows.reduce((n, r, i) => (r.id === id ? n : n + calc.amounts[i]), 0));

  const pickMethod = (row: Row, method: SalePaymentMethod) => {
    // Tarjeta y transferencia casi siempre son por el monto exacto: se propone, y se puede editar.
    setRow(row.id, { method, ...(method !== 'cash' && !row.amount ? { amount: centsToPesos(remainingFor(row.id)) } : {}) });
  };

  const addRow = () => {
    setRows((rs) => [...rs, { id: nextId, method: 'card', amount: '' }]);
    setNextId((n) => n + 1);
  };

  const reset = () => {
    setRows([{ id: 1, method: 'cash', amount: '' }]);
    setNotes('');
    setDiscount('');
    setNextId(2);
  };

  const submit = async () => {
    if (!valid || submitting) return;
    setSubmitting(true);
    try {
      const payments = rows
        .map((r, i) => ({ method: r.method, amountCents: calc.amounts[i] }))
        .filter((p) => p.amountCents > 0);
      await onConfirm({ payments, discountCents, notes: notes.trim() || undefined, totalCents: calc.totalCents, changeCents: calc.changeCents });
      reset();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer open={open} onClose={onClose} dismissible={!submitting}>
      <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerClassName="gap-4 px-5 pb-4">
        <View className="gap-2 rounded-2xl bg-secondary p-3">
          {lines.map((l) => (
            <View key={l.variantId} className="flex-row items-center gap-3">
              <ProductImage uri={l.imageUrl} size={36} />
              <Text className="flex-1 text-body-sm text-foreground" numberOfLines={1}>
                {l.quantity} × {l.name}
                {l.variantName ? ` · ${l.variantName}` : ''}
              </Text>
              <Text className="text-body-sm font-inter-medium text-foreground">{formatCents(l.unitPriceCents * l.quantity)}</Text>
            </View>
          ))}
        </View>

        <View className="gap-1.5">
          <View className="flex-row items-center justify-between gap-3">
            <Text className="text-body-sm font-inter-medium text-foreground">Descuento ($)</Text>
            <View className="w-36">
              <NumberInput numberType="currency" value={discount} onChangeValue={setDiscount} placeholder="$0.00" className="h-12 text-right" />
            </View>
          </View>
          {discountCapped ? <Text className="text-right text-body-xs text-amber-700">El descuento no puede igualar el subtotal. Se ajustó a {formatCents(discountCents)}.</Text> : null}
        </View>

        <View className="items-center gap-1">
          {discountCents > 0 ? (
            <Text className="text-body-sm text-muted-foreground">
              Subtotal {formatCents(subtotalCents)} · Descuento −{formatCents(discountCents)}
            </Text>
          ) : null}
          <Text className="text-body-sm text-muted-foreground">Total a cobrar</Text>
          <Text className="text-h1 font-inter-bold text-foreground">{formatCents(calc.totalCents)}</Text>
        </View>

        <View className="gap-3">
          <Text className="text-body-sm font-inter-medium text-foreground">Dinero recibido</Text>
          {rows.map((row, i) => (
            <View key={row.id} className="gap-2 rounded-2xl border border-border bg-card p-3">
              <View className="flex-row items-center gap-2">
                {METHODS.map((m) => {
                  const active = row.method === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => pickMethod(row, m)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      className={cn('flex-1 flex-row items-center justify-center gap-1 rounded-full border px-1 py-2', active ? 'border-primary bg-primary' : 'border-border bg-secondary')}
                    >
                      <Ionicons name={PAYMENT_ICONS[m] as IconName} size={13} color={active ? '#fff' : '#717171'} />
                      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} className={cn('shrink text-[12px] font-inter-medium', active ? 'text-primary-foreground' : 'text-foreground')}>{PAYMENT_METHOD_LABELS[m]}</Text>
                    </Pressable>
                  );
                })}
                {rows.length > 1 ? (
                  <Pressable onPress={() => setRows((rs) => rs.filter((r) => r.id !== row.id))} hitSlop={8} accessibilityLabel="Quitar pago">
                    <Ionicons name="close-circle" size={22} color="#9ca3af" />
                  </Pressable>
                ) : null}
              </View>
              <NumberInput
                numberType="currency"
                value={row.amount}
                onChangeValue={(v) => setRow(row.id, { amount: v })}
                placeholder="Dinero recibido"
              />
              {row.method === 'cash' ? (
                <View className="flex-row flex-wrap gap-2">
                  <Pressable onPress={() => setRow(row.id, { amount: centsToPesos(remainingFor(row.id)) })} className="rounded-full bg-secondary px-3 py-1.5">
                    <Text className="text-body-xs font-inter-medium text-foreground">Exacto</Text>
                  </Pressable>
                  {QUICK_CASH.map((n) => (
                    <Pressable key={n} onPress={() => setRow(row.id, { amount: String(n) })} className="rounded-full bg-secondary px-3 py-1.5">
                      <Text className="text-body-xs font-inter-medium text-foreground">${n}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          ))}
          <Pressable onPress={addRow} className="flex-row items-center justify-center gap-1.5 self-center rounded-full px-3 py-1.5" accessibilityRole="button">
            <Ionicons name="add-circle-outline" size={18} color="#090909" />
            <Text className="text-body-sm font-inter-medium text-foreground">Dividir pago</Text>
          </Pressable>
        </View>

        {calc.paid === 0 ? (
          <View className="items-center rounded-2xl bg-secondary px-4 py-3">
            <Text className="text-center text-body-sm text-muted-foreground">Captura el dinero recibido para habilitar el cobro.</Text>
          </View>
        ) : calc.missing > 0 ? (
          <View className="items-center gap-0.5 rounded-2xl bg-red-50 px-4 py-4">
            <Text className="text-body-xs font-inter-semibold uppercase tracking-widest text-red-700">Faltan</Text>
            <Text className="text-h2 font-inter-bold text-red-700">{formatCents(calc.missing)}</Text>
          </View>
        ) : calc.changeTooBig ? (
          <View className="items-center gap-0.5 rounded-2xl bg-red-50 px-4 py-4">
            <Text className="text-body-xs font-inter-semibold uppercase tracking-widest text-red-700">Vuelto {formatCents(calc.changeCents)}</Text>
            <Text className="text-center text-body-sm text-red-700">El cambio solo puede salir del efectivo recibido.</Text>
          </View>
        ) : calc.changeCents > 0 ? (
          <View className="items-center gap-0.5 rounded-2xl bg-emerald-600 px-4 py-4">
            <Text className="text-body-xs font-inter-semibold uppercase tracking-widest text-white/80">Vuelto a entregar</Text>
            <Text className="text-[40px] font-inter-bold leading-[46px] text-white">{formatCents(calc.changeCents)}</Text>
            <Text className="text-body-xs text-white/80">Recibido {formatCents(calc.paid)}</Text>
          </View>
        ) : (
          <View className="items-center gap-0.5 rounded-2xl bg-emerald-50 px-4 py-3">
            <Text className="text-body-md font-inter-semibold text-emerald-700">Pago exacto · sin cambio</Text>
          </View>
        )}

        <View className="gap-1.5">
          <Text className="text-body-sm font-inter-medium text-foreground">Notas (opcional)</Text>
          <Input value={notes} onChangeText={setNotes} placeholder="Ej. cliente frecuente" maxLength={500} />
        </View>
      </ScrollView>

      <View className="px-5 pb-2 pt-1">
        <StatusButton label={`Confirmar venta · ${formatCents(calc.totalCents)}`} status={submitting ? 'pending' : 'idle'} disabled={!valid} onPress={() => void submit()} />
      </View>
    </Drawer>
  );
}
