import '@/styles/global.css';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Appearance } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { PortalHost } from '@rn-primitives/portal';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query-client';
import { FeedbackProvider } from '@/components/feedback/feedback-provider';
import { FONTS } from '@/config/fonts';
import { SessionProvider, useSession } from '@/features/auth/session';

SplashScreen.preventAutoHideAsync();
// La app está diseñada solo en modo claro: se ignora el tema oscuro del teléfono.
Appearance.setColorScheme('light');

function Routes() {
  const { status } = useSession();
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const ready = status !== 'loading' && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // Al cerrar sesión, descartar los datos en caché del usuario anterior.
  useEffect(() => {
    if (status === 'signedOut') queryClient.clear();
  }, [status]);

  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={status === 'signedIn'}>
        <Stack.Screen name="(app)" />
        <Stack.Screen name="sale/[id]" />
        <Stack.Screen name="report" />
        <Stack.Screen name="reports" />
        <Stack.Screen name="reports-period" />
        <Stack.Screen name="cash" />
        <Stack.Screen name="cash-session/[id]" />
        <Stack.Screen name="stock-entry" />
        <Stack.Screen name="variant-new" />
        <Stack.Screen name="variant-find" />
        <Stack.Screen name="variant/[id]" />
        <Stack.Screen name="pending-sales" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="return/[id]" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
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
