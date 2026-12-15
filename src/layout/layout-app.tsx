import { Tabs } from 'expo-router/js-tabs';
import { useSession } from '@/features/auth/session';
import { AppDock } from '@/layout/components/app-dock';
import { NAV_ITEMS } from '@/layout/nav-items';

// Layout de la zona autenticada: pantallas + dock inferior.
export function LayoutApp() {
  const { can } = useSession();
  return (
    <Tabs tabBar={(props) => <AppDock {...props} />} screenOptions={{ headerShown: false }}>
      {NAV_ITEMS.map((i) => (
        <Tabs.Screen key={i.name} name={i.name} options={{ href: !i.permission || can(i.permission) ? undefined : null }} />
      ))}
    </Tabs>
  );
}
