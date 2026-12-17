import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Badge } from '@/components/ui/badge';
import { ErrorState } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { formatCents, formatDateTime } from '@/lib/format';
import { useCashSession } from '../hooks';
import { Breakdown, MovementItem } from './cash-screen';

/** Detalle de un turno de caja (abierto o cerrado): resultado del corte, cómo se calculó y sus movimientos. */
export function CashSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id) || null;
  const { data, isPending, isError, error, refetch } = useCashSession(sessionId);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center gap-3 px-5 py-3">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/cash'))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          className="size-10 items-center justify-center rounded-full bg-secondary"
        >
          <Ionicons name="chevron-back" size={22} color="#090909" />
        </Pressable>
        <Text className="flex-1 text-h4 font-inter-bold text-foreground">Corte de caja</Text>
      </View>

      {isPending ? (
        <ActivityIndicator className="mt-16" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <ScrollView contentContainerClassName="gap-4 px-5 pb-10">
          <Result session={data.session} />
          <Breakdown s={data.summary} />
          <View className="rounded-3xl border border-border bg-card px-4 py-2">
            <Text className="pb-1 pt-2 text-body-md font-inter-bold text-foreground">Entradas y retiros</Text>
            {data.movements.length ? (
              data.movements.map((m) => <MovementItem key={m.id} m={m} />)
            ) : (
              <Text className="pb-3 text-body-sm text-muted-foreground">Sin movimientos en este turno.</Text>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Result({ session }: { session: NonNullable<ReturnType<typeof useCashSession>['data']>['session'] }) {
  const open = session.status === 'open';
  const diff = session.differenceCents ?? 0;
  return (
    <View className="gap-3 rounded-3xl border border-border bg-card p-4">
      <View className="flex-row items-center justify-between">
        {open ? <Badge label="Turno abierto" tone="success" /> : diff === 0 ? <Badge label="La caja cuadró" tone="success" /> : diff < 0 ? <Badge label={`Faltante ${formatCents(-diff)}`} tone="danger" /> : <Badge label={`Sobrante ${formatCents(diff)}`} tone="warning" />}
      </View>
      {!open ? (
        <View className="flex-row gap-3">
          <View className="flex-1 rounded-2xl bg-secondary p-3">
            <Text className="text-body-xs text-muted-foreground">Esperado</Text>
            <Text className="text-body-lg font-inter-bold text-foreground">{formatCents(session.expectedCashCents ?? 0)}</Text>
          </View>
          <View className="flex-1 rounded-2xl bg-secondary p-3">
            <Text className="text-body-xs text-muted-foreground">Contado</Text>
            <Text className="text-body-lg font-inter-bold text-foreground">{formatCents(session.countedCashCents ?? 0)}</Text>
          </View>
        </View>
      ) : null}
      <View className="gap-0.5">
        <Text className="text-body-xs text-muted-foreground">Abierta {formatDateTime(session.openedAt)}</Text>
        {session.closedAt ? <Text className="text-body-xs text-muted-foreground">Cerrada {formatDateTime(session.closedAt)}</Text> : null}
        <Text className="text-body-xs text-muted-foreground">Incluye ventas en efectivo desde {formatDateTime(session.coversFrom)}</Text>
        {session.notes ? <Text className="pt-1 text-body-sm text-foreground">{session.notes}</Text> : null}
      </View>
    </View>
  );
}
