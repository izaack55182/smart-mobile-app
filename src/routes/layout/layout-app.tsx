import { Tabs } from "expo-router/js-tabs";
import { PERMISSIONS } from "@/constants/permissions";
import { useSession } from "@/features/auth/session";
import { useCatalogAutoSync } from "@/features/catalog/hooks/use-catalog-auto-sync";
import { useOutboxAutoSync } from "@/features/sales/hooks/use-outbox-auto-sync";
import { AppDock } from "@/routes/layout/components/app-dock";
import { NAV_ITEMS } from "@/routes/layout/nav-items";

// Layout de la zona autenticada: pantallas + dock inferior.
export function LayoutApp() {
  const { can } = useSession();
  // Catálogo local para consultar precios (y luego vender) sin conexión.
  useCatalogAutoSync(can(PERMISSIONS.productView));
  // Ventas hechas sin conexión: se envían solas cuando vuelve la red.
  useOutboxAutoSync(can(PERMISSIONS.saleCreate));
  return (
    <Tabs
      tabBar={(props) => <AppDock {...props} />}
      screenOptions={{ headerShown: false }}
    >
      {NAV_ITEMS.map((i) => (
        <Tabs.Screen
          key={i.name}
          name={i.name}
          options={{
            href: !i.permission || can(i.permission) ? undefined : null,
          }}
        />
      ))}
    </Tabs>
  );
}
