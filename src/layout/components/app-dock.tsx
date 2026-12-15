import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useSession } from '@/features/auth/session';
import { NAV_ITEMS } from '@/layout/nav-items';

// Dock de navegacion inferior (equivalente movil del app-sidebar de la web).
export function AppDock({ state, navigateToTab, insets }: BottomTabBarProps) {
  const { can } = useSession();
  const visible = NAV_ITEMS.filter((i) => !i.permission || can(i.permission));

  return (
    <View
      className="absolute inset-x-0 bottom-0 items-center px-4"
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      pointerEvents="box-none"
    >
      <View className="w-full flex-row justify-around rounded-3xl border border-border bg-background px-2 py-2 shadow-lg elevation-8">
        {visible.map((item) => {
          const route = state.routes.find((r) => r.name === item.name);
          if (!route) return null;
          const focused = state.routes[state.index]?.name === item.name;
          return (
            <Pressable
              key={item.name}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              className={`min-w-16 items-center rounded-2xl px-3 py-1.5 ${focused ? 'bg-primary' : ''}`}
            >
              <Ionicons name={focused ? item.iconActive : item.icon} size={22} color={focused ? '#fff' : '#6b7280'} />
              <Text className={`mt-0.5 text-[11px] font-inter-medium ${focused ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
