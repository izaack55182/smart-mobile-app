import { useState, type ComponentProps } from 'react';
import { ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Text } from '@/components/ui/text';
import { formatCents, formatDateTime } from '@/lib/format';
import { PAYMENT_METHOD_LABELS } from '../constants';
import type { SalePaymentMethod } from '../types';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type SaleSuccess = {
  /** null = quedó guardada en el teléfono, aún sin folio del servidor. */
  folio: string | null;
  totalCents: number;
  receivedCents: number;
  changeCents: number;
  occurredAt: string;
  sellerName: string | null;
  pieces: number;
  methods: SalePaymentMethod[];
};

export function SaleSuccessDrawer({ sale: current, onClose }: { sale: SaleSuccess | null; onClose: () => void }) {
  // Se conserva la última venta para que el contenido no desaparezca durante la animación de cierre.
  const [last, setLast] = useState<SaleSuccess | null>(null);
  if (current && current !== last) setLast(current);
  const sale = current ?? last;
  const pending = sale ? sale.folio === null : false;

  return (
    <Drawer open={!!current} onClose={onClose}>
      {sale ? (
        <ScrollView style={{ maxHeight: 640 }} contentContainerClassName="gap-4 px-5 pb-2" showsVerticalScrollIndicator={false}>
          <View className="items-center gap-1.5">
            <View className={`size-16 items-center justify-center rounded-full ${pending ? 'bg-amber-100' : 'bg-emerald-100'}`}>
              <Ionicons name={pending ? 'cloud-upload' : 'checkmark-circle'} size={36} color={pending ? '#b45309' : '#059669'} />
            </View>
            <Text className="text-h4 font-inter-bold text-foreground">{pending ? 'Venta guardada' : 'Venta registrada'}</Text>
            {sale.folio && sale.folio !== 'registrada' ? (
              <View className="rounded-full bg-secondary px-3 py-1">
                <Text className="text-body-sm font-inter-semibold text-foreground">{sale.folio}</Text>
              </View>
            ) : null}
            {pending ? <Text className="text-center text-body-sm text-muted-foreground">Se enviará sola cuando haya conexión, con la fecha y hora de esta venta.</Text> : null}
          </View>

          {sale.changeCents > 0 ? (
            <View className="items-center gap-1 rounded-3xl bg-emerald-600 px-4 py-5">
              <Text className="text-body-xs font-inter-semibold uppercase tracking-widest text-white/80">Entrega de cambio</Text>
              <Text className="text-[48px] font-inter-bold leading-[56px] text-white">{formatCents(sale.changeCents)}</Text>
            </View>
          ) : (
            <View className="items-center rounded-3xl bg-emerald-50 px-4 py-4">
              <Text className="text-body-md font-inter-semibold text-emerald-700">Pago exacto · sin cambio</Text>
            </View>
          )}

          {/* Comprobante */}
          <View className="overflow-hidden rounded-3xl border border-border bg-card">
            <Detail icon="cash-outline" label="Total" value={formatCents(sale.totalCents)} strong />
            <Detail icon="wallet-outline" label="Recibido" value={formatCents(sale.receivedCents)} />
            <Detail icon="card-outline" label="Pago" value={sale.methods.map((m) => PAYMENT_METHOD_LABELS[m] ?? m).join(' + ')} />
            <Detail icon="bag-handle-outline" label="Artículos" value={`${sale.pieces} ${sale.pieces === 1 ? 'pieza' : 'piezas'}`} />
            <Detail icon="calendar-outline" label="Fecha y hora" value={formatDateTime(sale.occurredAt)} />
            <Detail icon="person-outline" label="Atendió" value={sale.sellerName ?? '—'} last />
          </View>

          <Button label="Nueva venta" onPress={onClose} />
        </ScrollView>
      ) : null}
    </Drawer>
  );
}

function Detail({ icon, label, value, strong, last }: { icon: IconName; label: string; value: string; strong?: boolean; last?: boolean }) {
  return (
    <View className={`flex-row items-center gap-3 px-4 py-3 ${last ? '' : 'border-b border-border'}`}>
      <Ionicons name={icon} size={18} color="#717171" />
      <Text className="text-body-sm text-muted-foreground">{label}</Text>
      <Text className={`flex-1 text-right ${strong ? 'text-body-lg font-inter-bold' : 'text-body-md font-inter-medium'} text-foreground`} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}
