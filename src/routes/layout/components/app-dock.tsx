import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { useSession } from "@/features/auth/session";
import { useOutbox } from "@/features/sales/hooks/use-outbox";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@/routes/layout/nav-items";

type Item = (typeof NAV_ITEMS)[number];

// Dock de navegacion inferior (equivalente movil del app-sidebar de la web).
// Vender es la accion principal: siempre va resaltado y es un poco mas ancho.
// La seleccion es un indicador que se desliza entre pestanas (Animated del nucleo de RN, sin Reanimated).
export function AppDock({ state, navigateToTab, insets }: BottomTabBarProps) {
  const { can } = useSession();
  const { sales: waiting } = useOutbox();
  const visible = NAV_ITEMS.filter((i) => !i.permission || can(i.permission));

  const [layouts, setLayouts] = useState<Record<string, { x: number; w: number }>>({});
  const [x] = useState(() => new Animated.Value(0));
  const [w] = useState(() => new Animated.Value(0));
  const placed = useRef(false);

  const activeName = state.routes[state.index]?.name;
  const active = activeName ? layouts[activeName] : undefined;
  const ax = active?.x;
  const aw = active?.w;

  useEffect(() => {
    if (ax === undefined || aw === undefined) return;
    if (!placed.current) {
      // Primera medida: se coloca sin animar.
      x.setValue(ax);
      w.setValue(aw);
      placed.current = true;
      return;
    }
    const spring = { useNativeDriver: false, stiffness: 320, damping: 26, mass: 0.9 } as const;
    Animated.parallel([Animated.spring(x, { toValue: ax, ...spring }), Animated.spring(w, { toValue: aw, ...spring })]).start();
  }, [ax, aw, x, w]);

  return (
    <View className="absolute inset-x-0 bottom-0 px-4" style={{ paddingBottom: Math.max(insets.bottom, 12) }} pointerEvents="box-none">
      <View className="rounded-[28px] border border-border bg-background shadow-lg elevation-8">
        <View className="flex-row items-center gap-1 p-1.5">
          {/* Indicador de seleccion deslizante */}
          {active ? (
            <Animated.View pointerEvents="none" style={{ position: "absolute", top: 6, bottom: 6, left: x, width: w }}>
              <View className="flex-1 rounded-3xl bg-primary" />
            </Animated.View>
          ) : null}

          {visible.map((item) => {
            const route = state.routes.find((r) => r.name === item.name);
            if (!route) return null;
            return (
              <DockItem
                key={item.name}
                item={item}
                focused={activeName === item.name}
                badge={item.name === "sell" ? waiting.length : 0}
                onLayout={(l) => setLayouts((prev) => (prev[item.name]?.x === l.x && prev[item.name]?.w === l.w ? prev : { ...prev, [item.name]: l }))}
                onPress={() => {
                  if (activeName !== item.name) navigateToTab(route.key);
                }}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

function DockItem({ item, focused, badge, onLayout, onPress }: { item: Item; focused: boolean; badge: number; onLayout: (l: { x: number; w: number }) => void; onPress: () => void }) {
  const primary = item.name === "sell";
  const [scale] = useState(() => new Animated.Value(focused ? 1 : 0));

  useEffect(() => {
    Animated.timing(scale, { toValue: focused ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [focused, scale]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={item.label}
      onPress={onPress}
      onLayout={(e) => onLayout({ x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width })}
      // Sin seleccion, Vender conserva un fondo suave; al seleccionarse lo cubre el indicador deslizante.
      className={cn("items-center justify-center rounded-3xl py-2", primary ? "flex-[1.35]" : "flex-1", primary && !focused && "bg-primary/10")}
    >
      <Animated.View style={{ transform: [{ translateY: scale.interpolate({ inputRange: [0, 1], outputRange: [0, -1] }) }, { scale: scale.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}>
        <Ionicons name={focused ? item.iconActive : item.icon} size={primary ? 24 : 22} color={focused ? "#fff" : primary ? "#255c4b" : "#6b7280"} />
        {badge > 0 ? (
          <View className="absolute -right-2 -top-1.5 min-w-4 items-center rounded-full bg-amber-500 px-1">
            <Text className="text-[10px] font-inter-bold leading-4 text-white">{badge}</Text>
          </View>
        ) : null}
      </Animated.View>
      <Text
        numberOfLines={1}
        className={cn("mt-0.5 text-[11px]", focused ? "font-inter-semibold text-primary-foreground" : primary ? "font-inter-semibold text-primary" : "font-inter-medium text-muted-foreground")}
      >
        {item.label}
      </Text>
    </Pressable>
  );
}
