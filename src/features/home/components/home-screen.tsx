import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { PERMISSIONS } from '@/constants/permissions';
import { useSession } from '@/features/auth/session';

// Funciones que se iran habilitando por etapa; se muestran segun permisos reales de GET /me.
const FEATURES = [
  { label: 'Vender', permission: PERMISSIONS.saleCreate },
  { label: 'Catálogo', permission: PERMISSIONS.productView },
  { label: 'Entrada de stock', permission: PERMISSIONS.productStock },
  { label: 'Ventas y devoluciones', permission: PERMISSIONS.saleView },
];

export function HomeScreen() {
  const { user, permissions, can, signOut } = useSession();
  return (
    <SafeAreaView className="flex-1 bg-background p-5">
      <ScrollView contentContainerClassName="gap-3 pb-28">
        <Text className="mb-2 text-2xl font-bold text-foreground">Hola, {user?.name ?? 'usuario'}</Text>
        {FEATURES.filter((f) => can(f.permission)).map((f) => (
          <View key={f.label} className="flex-row justify-between rounded-xl border border-border p-4">
            <Text className="text-base text-foreground">{f.label}</Text>
            <Text className="text-muted">Próximamente</Text>
          </View>
        ))}
        <Text className="mt-2 text-xs text-muted">
          Permisos: {permissions.join(', ') || 'sin datos (sin conexión)'}
        </Text>
        <Button label="Cerrar sesión" variant="outline" onPress={signOut} className="mt-4" />
      </ScrollView>
    </SafeAreaView>
  );
}
