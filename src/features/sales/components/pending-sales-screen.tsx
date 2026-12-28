import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-view';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { useSession } from '@/features/auth/session';
import { formatCents, formatDateShort } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useOutbox } from '../hooks/use-outbox';
import { discardRejected } from '../outbox/outbox-store';
import { syncOutbox } from '../outbox/outbox-sync';
import { queryClient } from '@/lib/query-client';
import type { OutboxSale } from '../types';

export function PendingSalesScreen() {
  const feedback = useFeedback();
  const { sales, isLoading } = useOutbox();
  const { user } = useSession();
  const fromOther = (s: OutboxSale) => s.userId !== null && s.userId !== user?.id;
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    try {
      const o = await syncOutbox();
      if (o.offline) feedback.alert({ title: 'Sin conexión', description: 'Las ventas siguen guardadas en el teléfono. Se enviarán cuando haya red.' });
      else if (o.error) feedback.error({ title: 'No se pudieron enviar', description: o.error });
      else if (o.applied) feedback.success({ title: 'Ventas enviadas', description: `${o.applied} registrada${o.applied === 1 ? '' : 's'}${o.rejected ? ` · ${o.rejected} rechazada${o.rejected === 1 ? '' : 's'}` : ''}.` });
    } finally {
      setRetrying(false);
    }
  };

  const discard = async (sale: OutboxSale) => {
    const ok = await feedback.confirm({ title: '¿Descartar esta venta?', description: 'No se registrará en el servidor. Revisa antes que no haga falta corregirla.', confirmLabel: 'Descartar', destructive: true });
    if (!ok) return;
    await discardRejected(sale.clientEventId);
    await queryClient.invalidateQueries({ queryKey: ['outbox'] });
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/sell'))} hitSlop={8} accessibilityLabel="Volver">
          <Ionicons name="chevron-back" size={26} color="#090909" />
        </Pressable>
        <Text className="text-h3 font-inter-bold text-foreground">Ventas pendientes</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator className="mt-16" />
      ) : sales.length === 0 ? (
        <EmptyState title="Todo al día" description="No hay ventas guardadas en el teléfono sin enviar." />
      ) : (
        <ScrollView contentContainerClassName="gap-3 px-5 pb-10">
          {sales.map((s) => {
            const rejected = s.status === 'rejected';
            return (
              <View key={s.clientEventId} className={cn('gap-2 rounded-2xl border p-4', rejected ? 'border-destructive/30 bg-destructive/5' : 'border-amber-200 bg-amber-50')}>
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-1.5">
                    <Ionicons name={rejected ? 'alert-circle' : 'time-outline'} size={16} color={rejected ? '#f20024' : '#b45309'} />
                    <Text className={cn('text-body-sm font-inter-semibold', rejected ? 'text-destructive' : 'text-amber-700')}>{rejected ? 'Rechazada' : 'Pendiente de envío'}</Text>
                  </View>
                  <Text className="text-body-xs text-muted-foreground">{formatDateShort(s.occurredAt)}</Text>
                </View>
                {s.summary.map((it, i) => (
                  <Text key={i} className="text-body-sm text-foreground" numberOfLines={1}>{it.quantity} × {it.name}</Text>
                ))}
                <Text className="text-body-lg font-inter-bold text-foreground">{formatCents(s.totalCents)}</Text>
                {fromOther(s) && !rejected ? (
                  <Text className="text-body-xs text-amber-700">Venta de {s.userName ?? 'otro usuario'}: se enviará cuando inicie sesión en este teléfono.</Text>
                ) : null}
                {rejected ? (
                  <>
                    <Text className="text-body-xs text-destructive">{s.errorMessage}</Text>
                    <Button label="Descartar" variant="outline" onPress={() => void discard(s)} />
                  </>
                ) : s.attempts > 0 && !fromOther(s) ? (
                  <View className="gap-0.5">
                    {s.errorMessage ? <Text className="text-body-xs font-inter-medium text-amber-700">No se envió: {s.errorMessage}</Text> : null}
                    <Text className="text-body-xs text-muted-foreground">Intentos de envío: {s.attempts}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
          {sales.some((s) => s.status === 'pending' && !fromOther(s)) ? <Button label={retrying ? 'Enviando…' : 'Reintentar ahora'} disabled={retrying} onPress={() => void retry()} /> : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
