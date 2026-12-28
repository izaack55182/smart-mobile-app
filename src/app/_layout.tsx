import "@/styles/global.css";
import { initSentry, Sentry } from "@/lib/sentry";
import { useFonts } from "expo-font";
import { Stack, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef } from "react";
import { Appearance } from "react-native";
import { StatusBar } from "expo-status-bar";
import { PortalHost } from "@rn-primitives/portal";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { FeedbackProvider } from "@/components/feedback/feedback-provider";
import { FONTS } from "@/config/fonts";
import { PERMISSIONS } from "@/constants/permissions";
import { SessionProvider, useSession } from "@/features/auth/session";

initSentry();

SplashScreen.preventAutoHideAsync();
Appearance.setColorScheme("light");

const PROFILE_REFRESH_MS = 15_000;

function Routes() {
  const { status, can, refreshProfile } = useSession();
  const signedIn = status === "signedIn";

  const pathname = usePathname();
  const lastRefresh = useRef(0);
  useEffect(() => {
    if (!signedIn || Date.now() - lastRefresh.current < PROFILE_REFRESH_MS)
      return;
    lastRefresh.current = Date.now();
    void refreshProfile();
  }, [pathname, signedIn, refreshProfile]);
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const ready = status !== "loading" && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => {
    if (status === "signedOut") queryClient.clear();
  }, [status]);

  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(app)" />
        <Stack.Screen name="pending-sales" />
        <Stack.Screen name="settings" />
        <Stack.Protected guard={can(PERMISSIONS.saleView)}>
          <Stack.Screen name="sale/[id]" />
          <Stack.Screen name="report" />
          <Stack.Screen name="reports" />
          <Stack.Screen name="reports-period" />
        </Stack.Protected>
        <Stack.Protected guard={can(PERMISSIONS.saleReturn)}>
          <Stack.Screen name="return/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={can(PERMISSIONS.cashView)}>
          <Stack.Screen name="cash" />
          <Stack.Screen name="cash-session/[id]" />
        </Stack.Protected>
        <Stack.Protected
          guard={can(PERMISSIONS.productStock) && can(PERMISSIONS.productView)}
        >
          <Stack.Screen name="stock-entry" />
        </Stack.Protected>
        <Stack.Protected
          guard={can(PERMISSIONS.productEdit) && can(PERMISSIONS.productView)}
        >
          <Stack.Screen name="variant-new" />
          <Stack.Screen name="variant-find" />
          <Stack.Screen name="variant/[id]" />
        </Stack.Protected>
      </Stack.Protected>
      <Stack.Protected guard={status === "signedOut"}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <FeedbackProvider>
          <StatusBar style="dark" />
          <Routes />
          <PortalHost />
        </FeedbackProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}

export default Sentry.wrap(RootLayout);
