import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Text } from '@/components/ui/text';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { useSession } from '@/features/auth/session';
import { useCatalogSyncState } from '@/features/catalog/sync/sync-state';
import { refreshCatalog } from '@/features/catalog/sync/refresh-catalog';
import { useOutbox } from '@/features/sales/hooks/use-outbox';
import { useOnline } from '@/hooks/use-online';
import { useAppUpdate } from '../hooks/use-app-update';
import { formatDateShort } from '@/lib/format';
import { cn } from '@/lib/utils';

type IconName = ComponentProps<typeof Ionicons>['name'];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="px-2 text-body-sm font-inter-medium text-muted-foreground">{title}</Text>
      <View className="overflow-hidden rounded-3xl border border-border bg-card">{children}</View>
    </View>
  );
}

type RowProps = {
  icon?: IconName;
  label: string;
  hint?: string;
  value?: string;
  onPress?: () => void;
  destructive?: boolean;
  busy?: boolean;
  /** Punto rojo junto al título (algo pendiente). */
  alert?: boolean;
  chevron?: boolean;
  last?: boolean;
};

function Row({ icon, label, hint, value, onPress, destructive, busy, alert, chevron = !!onPress, last }: RowProps) {
  const body = (
    <View className={cn('min-h-16 flex-row items-center gap-3 px-4 py-3', !last && 'border-b border-border')}>
      {icon ? (
        <View className={cn('size-10 items-center justify-center rounded-full', destructive ? 'bg-destructive/10' : 'bg-secondary')}>
          <Ionicons name={icon} size={20} color={destructive ? '#f20024' : '#090909'} />
        </View>
      ) : null}
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text className={cn('text-body-md font-inter-medium', destructive ? 'text-destructive' : 'text-foreground')}>{label}</Text>
          {alert ? <View accessibilityLabel="Pendiente" className="size-2.5 rounded-full bg-destructive" /> : null}
        </View>
        {hint ? <Text className="text-body-xs text-muted-foreground">{hint}</Text> : null}
      </View>
      {value ? <Text className="max-w-[45%] text-body-sm text-muted-foreground" numberOfLines={1}>{value}</Text> : null}
      {busy ? <ActivityIndicator size="small" /> : chevron ? <Ionicons name="chevron-forward" size={18} color="#9ca3af" /> : null}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" className="active:bg-secondary">
      {body}
    </Pressable>
  ) : (
    body
  );
}

export function SettingsScreen() {
  const { user, permissions, signOut } = useSession();
  const feedback = useFeedback();
  const online = useOnline();
  const { syncing, lastSyncAt, offline } = useCatalogSyncState();
  const outbox = useOutbox();
  const update = useAppUpdate();
  const [showPerms, setShowPerms] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const connected = online && !offline;
  const initial = (user?.name ?? '?').trim().charAt(0).toUpperCase();

  // Con distribución por APK (sin Play Store) se abre el enlace de descarga del APK más reciente; si no hay enlace, la ficha de Google Play.
  const openPlayStore = async () => {
    const downloadUrl = process.env.EXPO_PUBLIC_UPDATE_URL;
    if (downloadUrl) {
      try {
        await Linking.openURL(downloadUrl);
      } catch {
        feedback.error({ title: 'No se pudo abrir el enlace', description: 'Inténtalo de nuevo o pide el APK más reciente.' });
      }
      return;
    }
    const pkg = Constants.expoConfig?.android?.package;
    if (!pkg) {
      feedback.error({ title: 'No disponible', description: 'Esta versión no tiene configurado su identificador de Google Play.' });
      return;
    }
    try {
      await Linking.openURL(`market://details?id=${pkg}`);
    } catch {
      try {
        await Linking.openURL(`https://play.google.com/store/apps/details?id=${pkg}`);
      } catch {
        feedback.error({ title: 'No se pudo abrir Google Play', description: 'Revisa que Google Play esté instalado e inténtalo de nuevo.' });
      }
    }
  };

  /** Con actualización disponible la instala desde Play dentro de la app; si no hay, vuelve a consultar y avisa. */
  const handleUpdate = async () => {
    if (process.env.EXPO_PUBLIC_UPDATE_URL) return openPlayStore();
    if (!update.available) {
      setCheckingUpdate(true);
      const found = await update.check();
      setCheckingUpdate(false);
      if (!found) {
        feedback.info({ title: 'Ya tienes la última versión', description: `Versión ${Constants.expoConfig?.version ?? '—'}. Si acabas de publicar una nueva, Google Play puede tardar unos minutos en ofrecerla.` });
        return;
      }
    }
    if (!(await update.start())) await openPlayStore();
  };

  const handleSignOut = async () => {
    const waiting = outbox.sales.length;
    const ok = await feedback.confirm({
      title: '¿Cerrar sesión?',
      description: waiting
        ? `Tienes ${waiting} venta${waiting === 1 ? '' : 's'} sin enviar. Se conservarán en el teléfono y solo se enviarán cuando su vendedor vuelva a iniciar sesión.`
        : 'Tendrás que volver a iniciar sesión con conexión para usar la app.',
      confirmLabel: 'Cerrar sesión',
      destructive: true,
    });
    if (!ok) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center px-5 pb-2 pt-2">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          className="size-11 items-center justify-center rounded-full bg-secondary"
        >
          <Ionicons name="arrow-back" size={22} color="#090909" />
        </Pressable>
        <Text className="-ml-11 flex-1 text-center text-h4 font-inter-semibold text-foreground">Configuración</Text>
      </View>

      <ScrollView contentContainerClassName="gap-5 px-5 pb-12 pt-3" showsVerticalScrollIndicator={false}>
        <View className="flex-row items-center gap-4 rounded-3xl border border-border bg-card p-4">
          <View className="size-16 items-center justify-center rounded-full bg-primary">
            <Text className="text-h2 font-inter-bold text-primary-foreground">{initial}</Text>
          </View>
          <View className="flex-1">
            <Text className="text-h4 font-inter-bold text-foreground" numberOfLines={1}>{user?.name ?? 'Usuario'}</Text>
            {user?.username ? <Text className="text-body-sm text-muted-foreground" numberOfLines={1}>@{user.username}</Text> : null}
          </View>
        </View>

        <Section title="Sincronización">
          <Row icon={connected ? 'cloud-done-outline' : 'cloud-offline-outline'} label="Conexión" value={syncing ? 'Sincronizando…' : connected ? 'En línea' : 'Sin conexión'} />
          <Row
            icon="refresh"
            label="Actualizar catálogo"
            hint={lastSyncAt ? `Última vez: ${formatDateShort(new Date(lastSyncAt).toISOString())}` : 'Aún sin descargar'}
            onPress={() => void refreshCatalog({ full: true })}
            busy={syncing}
          />
          <Row
            icon="cloud-upload-outline"
            label="Ventas en espera"
            value={outbox.sales.length ? String(outbox.sales.length) : 'Ninguna'}
            onPress={() => router.push('/pending-sales')}
            last
          />
        </Section>

        <Section title="Cuenta">
          <Row icon="key-outline" label="Permisos" value={permissions.length ? `${permissions.length} activos` : 'Sin datos'} onPress={() => setShowPerms((v) => !v)} last={!showPerms && Platform.OS !== 'android'} />
          {showPerms ? (
            <View className="flex-row flex-wrap gap-2 px-4 py-3">
              {permissions.map((p) => (
                <View key={p} className="rounded-full bg-secondary px-3 py-1">
                  <Text className="text-body-xs text-foreground">{p}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {Platform.OS === 'android' ? (
            <Row
              icon="logo-google-playstore"
              label="Actualizar app"
              hint={`${update.available ? 'Actualización disponible' : process.env.EXPO_PUBLIC_UPDATE_URL ? 'Descargar la última versión' : 'Buscar en Google Play'} · versión ${Constants.expoConfig?.version ?? '—'}`}
              alert={update.available}
              busy={checkingUpdate}
              onPress={() => void handleUpdate()}
              last
            />
          ) : null}
        </Section>

        <Section title="Acerca de">
          <Row icon="information-circle-outline" label="Versión" value={Constants.expoConfig?.version ?? '—'} />
          <Row
            icon="cloud-download-outline"
            label="Actualización"
            hint={Updates.channel ? `Canal ${Updates.channel}` : undefined}
            value={Updates.isEmbeddedLaunch ? 'De fábrica' : `Recibida · ${(Updates.updateId ?? '').slice(0, 8)}`}
            last
          />
        </Section>

        <Section title="Sesión">
          <Row icon="log-out-outline" label="Cerrar sesión" destructive onPress={() => void handleSignOut()} busy={signingOut} last />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}
