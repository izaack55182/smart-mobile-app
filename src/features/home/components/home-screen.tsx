import { useCallback, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { PERMISSIONS } from '@/constants/permissions';
import { useSession } from '@/features/auth/session';
import { refreshCatalog } from '@/features/catalog/sync/refresh-catalog';
import { useCash } from '@/features/cash/hooks';
import { useCloseout } from '@/features/sales/hooks/use-closeout';
import { useSalesReport } from '@/features/sales/hooks/use-sales';
import { useOutbox } from '@/features/sales/hooks/use-outbox';
import { useOnline } from '@/hooks/use-online';
import { formatCents } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ConnectionStatus } from '@/routes/layout/components/connection-status';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Colores para diferenciar cada acceso de un vistazo: fondo suave del icono y el color del icono. */
const TONES = {
  green: { bg: 'bg-emerald-100', icon: '#047857' },
  blue: { bg: 'bg-blue-100', icon: '#1d4ed8' },
  violet: { bg: 'bg-violet-100', icon: '#6d28d9' },
  amber: { bg: 'bg-amber-100', icon: '#b45309' },
  teal: { bg: 'bg-teal-100', icon: '#0f766e' },
  rose: { bg: 'bg-rose-100', icon: '#be123c' },
} as const;

type Action = { label: string; hint: string; icon: IconName; href: Href; permission: string; also?: string; tone: keyof typeof TONES; primary?: boolean };

// Los accesos se agrupan por tema; una sección sin accesos permitidos no se muestra.
const SECTIONS: { title: string; actions: Action[] }[] = [
  {
    title: 'Ventas',
    actions: [
      { label: 'Vender', hint: 'Cobrar una venta', icon: 'cart', href: '/sell', permission: PERMISSIONS.saleCreate, tone: 'green', primary: true },
      { label: 'Ver ventas', hint: 'Historial y cambios', icon: 'receipt', href: '/sales', permission: PERMISSIONS.saleView, tone: 'blue' },
      { label: 'Reportes', hint: 'Día, semana y mes', icon: 'bar-chart', href: '/reports', permission: PERMISSIONS.saleView, tone: 'violet' },
    ],
  },
  {
    title: 'Caja',
    actions: [{ label: 'Caja', hint: 'Fondo, retiros y corte', icon: 'wallet', href: '/cash', permission: PERMISSIONS.cashView, tone: 'blue' }],
  },
  {
    title: 'Inventario',
    actions: [
      { label: 'Entrada de stock', hint: 'Escanear y registrar', icon: 'barcode', href: '/stock-entry', permission: PERMISSIONS.productStock, also: PERMISSIONS.productView, tone: 'teal' },
    ],
  },
  {
    title: 'Productos',
    actions: [
      { label: 'Consultar precio', hint: 'Escanear o buscar', icon: 'pricetags', href: '/catalog', permission: PERMISSIONS.productView, tone: 'amber' },
      { label: 'Nuevo producto', hint: 'Dar de alta', icon: 'add-circle', href: '/variant-new', permission: PERMISSIONS.productEdit, also: PERMISSIONS.productView, tone: 'green' },
      { label: 'Editar producto', hint: 'Buscar o escanear', icon: 'create', href: '/variant-find', permission: PERMISSIONS.productEdit, also: PERMISSIONS.productView, tone: 'rose' },
    ],
  },
];

// Saludo según la hora, con su icono y color (mañana ámbar, tarde naranja, noche índigo).
function greeting() {
  const h = new Date().getHours();
  if (h < 12) return { text: 'Buenos días', icon: 'sunny' as const, color: '#b45309', bg: 'bg-amber-100' };
  if (h < 19) return { text: 'Buenas tardes', icon: 'partly-sunny' as const, color: '#c2410c', bg: 'bg-orange-100' };
  return { text: 'Buenas noches', icon: 'moon' as const, color: '#4338ca', bg: 'bg-indigo-100' };
}

/** "miércoles 16 de diciembre" */
function todayLabel() {
  return new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Mexico_City' });
}

export function HomeScreen() {
  const { user, can, refreshProfile } = useSession();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  // Jalar hacia abajo: permisos vigentes (GET /me), datos de la pantalla (resumen de hoy) y catálogo local (stock).
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refreshProfile(),
        queryClient.invalidateQueries({ queryKey: ['sales'] }),
        queryClient.invalidateQueries({ queryKey: ['cash'] }),
        refreshCatalog().catch(() => {}), // sin conexión: se queda con el catálogo local
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [refreshProfile, queryClient]);
  const online = useOnline();
  const outbox = useOutbox();
  const hello = greeting();
  const firstName = user?.name?.split(' ')[0] ?? 'usuario';
  const sections = SECTIONS.map((sec) => ({ ...sec, actions: sec.actions.filter((a) => can(a.permission) && (!a.also || can(a.also))) })).filter((sec) => sec.actions.length > 0);
  const waiting = outbox.sales.length;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScrollView
        contentContainerClassName="gap-4 px-5 pb-32 pt-2"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
      >
        <View className="flex-row items-center gap-3">
          <Pressable onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Mi cuenta">
            <Avatar name={user?.name ?? '?'} size={52} />
          </Pressable>
          <View className="flex-1 gap-0.5">
            <View className={cn('flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-0.5', hello.bg)}>
              <Ionicons name={hello.icon} size={13} color={hello.color} />
              <Text className="text-body-xs font-inter-semibold" style={{ color: hello.color }}>{hello.text}</Text>
            </View>
            <Text className="text-h3 font-inter-bold text-foreground" numberOfLines={1}>{firstName}</Text>
            <Text className="text-body-xs capitalize text-muted-foreground" numberOfLines={1}>{todayLabel()}</Text>
          </View>
          <View className="flex-row items-center gap-2">
            <ConnectionStatus />
            <Pressable onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Configuración y cuenta" hitSlop={8} className="size-11 items-center justify-center rounded-full bg-secondary">
              <Ionicons name="settings-outline" size={20} color="#090909" />
            </Pressable>
          </View>
        </View>

        {!online ? (
          <View className="flex-row items-center gap-2 rounded-2xl bg-amber-100 px-3 py-2.5">
            <Ionicons name="cloud-offline-outline" size={18} color="#b45309" />
            <Text className="flex-1 text-body-sm font-inter-medium text-amber-700">Sin conexión · puedes seguir vendiendo y consultando precios</Text>
          </View>
        ) : null}

        {waiting > 0 ? (
          <Pressable onPress={() => router.push('/pending-sales')} className="flex-row items-center gap-2 rounded-2xl bg-amber-100 px-3 py-2.5" accessibilityRole="button">
            <Ionicons name="cloud-upload-outline" size={18} color="#b45309" />
            <Text className="flex-1 text-body-sm font-inter-medium text-amber-700">
              {waiting} venta{waiting === 1 ? '' : 's'} en espera de envío
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#b45309" />
          </Pressable>
        ) : null}

        {can(PERMISSIONS.saleView) ? <TodayCard online={online} /> : null}

        {sections.map((sec) => (
          <View key={sec.title} className="gap-3">
            {/* Separador de sección: título y línea. */}
            <View className="mt-2 flex-row items-center gap-3">
              <Text className="text-body-sm font-inter-bold uppercase tracking-widest text-muted-foreground">{sec.title}</Text>
              <View className="h-px flex-1 bg-border" />
            </View>
            <View className="flex-row flex-wrap gap-3">
              {sec.actions.map((a) => {
                const tone = TONES[a.tone];
                return (
                  <Pressable
                    key={a.label}
                    onPress={() => router.push(a.href)}
                    accessibilityRole="button"
                    className={cn('justify-between rounded-3xl p-4 active:opacity-80', a.primary ? 'min-h-24 w-full flex-row items-center gap-4 bg-primary' : 'min-h-28 w-[48%] border border-border bg-card')}
                  >
                    <View className={cn('size-11 items-center justify-center rounded-full', a.primary ? 'bg-white/20' : tone.bg)}>
                      <Ionicons name={a.icon} size={24} color={a.primary ? '#fff' : tone.icon} />
                    </View>
                    <View className={cn(a.primary && 'flex-1')}>
                      <Text className={cn('text-body-lg font-inter-bold', a.primary ? 'text-primary-foreground' : 'text-foreground')}>{a.label}</Text>
                      <Text className={cn('text-body-xs', a.primary ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{a.hint}</Text>
                    </View>
                    {a.primary ? <Ionicons name="chevron-forward" size={20} color="#fff" /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>

    </SafeAreaView>
  );
}

/** Venta neta del día (en centavos, $1,000) a partir de la cual la tarjeta de Inicio cambia de fondo. */
const GREEN_CARD_CENTS = 100_000;

function TodayCard({ online }: { online: boolean }) {
  // Mismo reporte y mismo neto (cierre ajustado) que Reportes y Ventas, para que las cifras nunca difieran.
  const report = useSalesReport({ period: 'today' });
  const closeout = useCloseout(report.data?.report);
  const adj = closeout && closeout.ready && closeout.consistent ? closeout : null;
  const { can } = useSession();
  const cash = useCash(can(PERMISSIONS.cashView));
  const s = report.data?.report.summary;
  const net = s ? (adj ? adj.netCents : s.netCents) : 0;
  const green = !!s && net >= GREEN_CARD_CENTS;
  // Sobre el fondo verde todo el texto va en blanco; si no, los colores normales del tema.
  const muted = green ? 'text-white/80' : 'text-muted-foreground';
  const strong = green ? 'text-white' : 'text-foreground';

  return (
    <Pressable
      onPress={() => router.push('/reports')}
      className={cn('gap-3 rounded-3xl border p-4', green ? 'border-green-600 bg-green-600' : 'border-border bg-card')}
      accessibilityRole="button"
    >
      <View className="flex-row items-center justify-between">
        <Text className={cn('text-body-sm', muted)}>Ventas de hoy</Text>
        <Ionicons name="chevron-forward" size={16} color={green ? 'rgba(255,255,255,0.8)' : '#9ca3af'} />
      </View>
      {report.isPending ? (
        <ActivityIndicator className="self-start" />
      ) : s ? (
        <>
          <Text className={cn('font-inter-bold', strong)} style={{ fontSize: 48, lineHeight: 56 }} adjustsFontSizeToFit numberOfLines={1}>
            {formatCents(net)}
          </Text>
          <View className="flex-row gap-6">
            <Stat label="Ventas" value={String(adj ? adj.salesCount : s.salesCount)} muted={muted} strong={strong} />
            <Stat label="Ticket promedio" value={formatCents(adj ? adj.averageTicketCents : s.averageTicketCents)} muted={muted} strong={strong} />
            {s.returnsCount > 0 ? <Stat label="Cambios" value={String(s.returnsCount)} muted={muted} strong={strong} /> : null}
          </View>
          {cash.data ? (
            <View className={cn('gap-0.5 border-t pt-3', green ? 'border-white/30' : 'border-border')}>
              {cash.data.open ? (
                <>
                  <View className="flex-row items-center justify-between">
                    <Text className={cn('text-body-sm', muted)}>Debe haber en caja</Text>
                    <Text className={cn('text-body-lg font-inter-bold', strong)}>{formatCents(cash.data.summary.expectedCashCents)}</Text>
                  </View>
                  <Text className={cn('text-body-xs', muted)}>
                    Fondo {formatCents(cash.data.summary.openingFloatCents)} + efectivo cobrado {formatCents(cash.data.summary.cashSalesCents + cash.data.summary.movementsInCents - cash.data.summary.cashRefundsCents - cash.data.summary.movementsOutCents)}
                  </Text>
                </>
              ) : (
                <Text className={cn('text-body-sm', muted)}>Caja cerrada · ábrela desde Caja</Text>
              )}
            </View>
          ) : null}
        </>
      ) : (
        <Text className={cn('text-body-sm', muted)}>{online ? 'No se pudo cargar el resumen.' : 'El resumen necesita conexión.'}</Text>
      )}
    </Pressable>
  );
}

function Stat({ label, value, muted, strong }: { label: string; value: string; muted: string; strong: string }) {
  return (
    <View>
      <Text className={cn('text-body-xs', muted)}>{label}</Text>
      <Text className={cn('text-body-md font-inter-semibold', strong)}>{value}</Text>
    </View>
  );
}
