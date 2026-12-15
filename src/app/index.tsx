import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/auth/session';

// Funciones que se iran habilitando por etapa; se muestran segun permisos reales de GET /me.
const FEATURES = [
  { label: 'Vender', permission: 'sale.create' },
  { label: 'Catálogo', permission: 'product.view' },
  { label: 'Entrada de stock', permission: 'product.stock' },
  { label: 'Ventas y devoluciones', permission: 'sale.view' },
];

export default function Home() {
  const { user, permissions, can, signOut } = useSession();
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ gap: 12 }}>
        <Text style={styles.title}>Hola, {user?.name ?? 'usuario'}</Text>
        {FEATURES.filter((f) => can(f.permission)).map((f) => (
          <View key={f.label} style={styles.card}>
            <Text style={styles.cardText}>{f.label}</Text>
            <Text style={styles.soon}>Próximamente</Text>
          </View>
        ))}
        <Text style={styles.perms}>Permisos: {permissions.join(', ') || 'sin datos (sin conexión)'}</Text>
        <Pressable style={styles.logout} onPress={signOut}>
          <Text style={styles.logoutText}>Cerrar sesión</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 8 },
  card: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 16, flexDirection: 'row', justifyContent: 'space-between' },
  cardText: { fontSize: 16 },
  soon: { color: '#888' },
  perms: { color: '#666', fontSize: 12, marginTop: 8 },
  logout: { borderWidth: 1, borderColor: '#111', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 16 },
  logoutText: { fontWeight: '600' },
});
