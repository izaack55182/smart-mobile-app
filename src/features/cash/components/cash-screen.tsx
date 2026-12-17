import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PaginatedList } from '@/components/ui/paginated-list';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorState } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { PERMISSIONS } from '@/constants/permissions';
import { useSession } from '@/features/auth/session';
import { useOnline } from '@/hooks/use-online';
import { formatCents, formatDateTime } from '@/lib/format';
import { useCash, useCashSessions } from '../hooks';
import type { CashMovement, CashSession, CashSummary } from '../types';
import { CashDrawer, type CashMode } from './cash-drawer';

type Tab = 'current' | 'history';

function Row({ label, cents, sign, strong }: { label: string; cents: number; sign?: '+' | '−'; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className={strong ? 'text-body-md font-inter-semibold text-foreground' : 'text-body-sm text-muted-foreground'}>{label}</Text>
      <Text className={strong ? 'text-body-md font-inter-bold text-foreground' : 'text-body-sm text-foreground'}>
        {sign ? `${sign} ` : ''}{formatCents(cents)}
      </Text>
    </View>
  );
}

/** Cómo se llega al efectivo esperado, con la misma cuenta del servidor. */
export function Breakdown({ s }: { s: CashSummary }) {
  return (
    <View className="gap-2.5 rounded-3xl border border-border bg-card p-4">
      <Text className="text-body-md font-inter-bold text-foreground">Cómo se calcula</Text>
      <Row label="Fondo inicial" cents={s.openingFloatCents} />
      <Row label={`Ventas en efectivo (${s.salesCount})`} cents={s.cashSalesCents} sign="+" />
      <Row label="Entradas" cents={s.movementsInCents} sign="+" />
      <Row label="Cambios y devoluciones en efectivo" cents={s.cashRefundsCents} sign="−" />
      <Row label="Retiros" cents={s.movementsOutCents} sign="−" />
      <View className="border-t border-border pt-2.5">
        <Row label="Efectivo esperado" cents={s.expectedCashCents} strong />
      </View>
      {s.cardSalesCents > 0 || s.transferSalesCents > 0 ? (
        <View className="gap-1 border-t border-border pt-2.5">
          <Text className="text-body-xs text-muted-foreground">Solo informativo (no es efectivo en caja)</Text>
          {s.cardSalesCents > 0 ? <Row label="Tarjeta" cents={s.cardSalesCents} /> : null}
          {s.transferSalesCents > 0 ? <Row label="Transferencia" cents={s.transferSalesCents} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export function MovementItem({ m }: { m: CashMovement }) {
  const income = m.type === 'in';
  return (
    <View className="flex-row items-center gap-3 py-2.5">
      <View className={`size-9 items-center justify-center rounded-full ${income ? 'bg-blue-100' : 'bg-amber-100'}`}>
        <Ionicons name={income ? 'arrow-down' : 'arrow-up'} size={18} color={income ? '#1d4ed8' : '#b45309'} />
      </View>
      <View className="flex-1">
        <Text className="text-body-md font-inter-medium text-foreground" numberOfLines={1}>{m.reason}</Text>
        <Text className="text-body-xs text-muted-foreground">{formatDateTime(m.createdAt)}</Text>
      </View>
      <Text className={`text-body-md font-inter-semibold ${income ? 'text-blue-700' : 'text-amber-700'}`}>{income ? '+' : '−'} {formatCents(m.amountCents)}</Text>
    </View>
  );
}

function CurrentTab() {
  const { can } = useSession();
  const online = useOnline();
  const { data, isPending, isError, error, refetch, isRefetching } = useCash();
  const [mode, setMode] = useState<CashMode | null>(null);
  const manage = can(PERMISSIONS.cashManage);

  if (isPending) return <ActivityIndicator className="mt-16" />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;

  const expected = data.open ? data.summary.expectedCashCents : 0;
  return (
    <>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-10" refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}>
        {!online ? <Text className="text-body-xs text-amber-700">Sin conexión: la caja necesita red para registrar movimientos.</Text> : null}
        {data.open ? (
          <>
            <View className="gap-1 rounded-3xl bg-primary p-5">
              <View className="flex-row items-center justify-between">
                <Text className="text-body-sm font-inter-medium text-primary-foreground/70">Efectivo esperado en caja</Text>
                <View className="rounded-full bg-white/20 px-2.5 py-1">
                  <Text className="text-body-xs font-inter-semibold text-primary-foreground">Abierta</Text>
                </View>
              </View>
              <Text className="text-h1 font-inter-bold text-primary-foreground">{formatCents(expected)}</Text>
              <Text className="text-body-xs text-primary-foreground/70">Abierta {formatDateTime(data.session.openedAt)}</Text>
              <Text className="text-body-xs text-primary-foreground/70">Incluye ventas en efectivo desde {formatDateTime(data.session.coversFrom)}</Text>
            </View>

            {manage ? (
              <View className="gap-3">
                <View className="flex-row gap-3">
                  <View className="flex-1"><Button label="Entrada" variant="outline" disabled={!online} onPress={() => setMode('in')} /></View>
                  <View className="flex-1"><Button label="Retiro" variant="outline" disabled={!online} onPress={() => setMode('out')} /></View>
                </View>
                <Button label="Hacer corte y cerrar caja" variant="destructive" disabled={!online} onPress={() => setMode('close')} />
              </View>
            ) : null}

            <Breakdown s={data.summary} />

            <View className="rounded-3xl border border-border bg-card px-4 py-2">
              <Text className="pb-1 pt-2 text-body-md font-inter-bold text-foreground">Entradas y retiros</Text>
              {data.movements.length ? (
                data.movements.map((m) => <MovementItem key={m.id} m={m} />)
              ) : (
                <Text className="pb-3 text-body-sm text-muted-foreground">Sin movimientos en este turno.</Text>
              )}
            </View>
          </>
        ) : (
          <View className="items-center gap-3 rounded-3xl border border-border bg-card p-6">
            <View className="size-14 items-center justify-center rounded-full bg-secondary">
              <Ionicons name="lock-closed" size={28} color="#717171" />
            </View>
            <Text className="text-h4 font-inter-bold text-foreground">Caja cerrada</Text>
            <Text className="text-center text-body-sm text-muted-foreground">Puedes vender igual; abrir la caja sirve para llevar el efectivo y hacer el corte.</Text>
            {manage ? <Button label="Abrir caja" disabled={!online} onPress={() => setMode('open')} /> : null}
          </View>
        )}
      </ScrollView>
      <CashDrawer mode={mode} onClose={() => setMode(null)} expectedCents={expected} />
    </>
  );
}

function SessionRow({ s }: { s: CashSession }) {
  const open = s.status === 'open';
  const diff = s.differenceCents ?? 0;
  return (
    <Pressable onPress={() => router.push(`/cash-session/${s.id}`)} accessibilityRole="button" className="gap-2 rounded-3xl border border-border bg-card p-4 active:opacity-80">
      <View className="flex-row items-center justify-between">
        <Text className="text-body-md font-inter-semibold text-foreground">{formatDateTime(s.openedAt)}</Text>
        {open ? <Badge label="Abierta" tone="success" /> : diff === 0 ? <Badge label="Cuadra" tone="success" /> : diff < 0 ? <Badge label={`Faltante ${formatCents(-diff)}`} tone="danger" /> : <Badge label={`Sobrante ${formatCents(diff)}`} tone="warning" />}
      </View>
      {!open ? (
        <View className="gap-1">
          <Row label="Esperado" cents={s.expectedCashCents ?? 0} />
          <Row label="Contado" cents={s.countedCashCents ?? 0} />
          {s.closedAt ? <Text className="text-body-xs text-muted-foreground">Cerrada {formatDateTime(s.closedAt)}</Text> : null}
          {s.notes ? <Text className="text-body-xs text-muted-foreground">{s.notes}</Text> : null}
        </View>
      ) : (
        <Text className="text-body-xs text-muted-foreground">Fondo inicial {formatCents(s.openingFloatCents)}</Text>
      )}
    </Pressable>
  );
}

function HistoryTab() {
  const query = useCashSessions();
  return <PaginatedList query={query} keyExtractor={(s) => String(s.id)} renderItem={(s) => <SessionRow s={s} />} emptyTitle="Sin cortes" emptyDescription="Aún no hay turnos de caja." />;
}

export function CashScreen() {
  const [tab, setTab] = useState<Tab>('current');
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center gap-3 px-5 py-3">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          className="size-10 items-center justify-center rounded-full bg-secondary"
        >
          <Ionicons name="chevron-back" size={22} color="#090909" />
        </Pressable>
        <Text className="flex-1 text-h4 font-inter-bold text-foreground">Caja</Text>
      </View>
      <View className="px-5 pb-3">
        <SegmentedControl<Tab>
          options={[
            { label: 'Turno actual', value: 'current' },
            { label: 'Cortes', value: 'history' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'current' ? <CurrentTab /> : <HistoryTab />}
    </SafeAreaView>
  );
}
