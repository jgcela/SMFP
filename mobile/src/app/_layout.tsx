// Root of the app: the saved session, then one of three places. No school yet:
// choose the school. School but not signed in: sign in. Otherwise: the tabs.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { APP_VERSION, request, versionAtLeast } from '@/lib/api';
import { SessionProvider, useSession } from '@/lib/session';
import { space, useColors } from '@/lib/theme';
import { Text } from '@/ui/kit';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 60_000 } },
});

function UpdateNeeded() {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.page, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md }}>
      <Text size="big" tone="ink" style={{ textAlign: 'center' }}>Please update the app</Text>
      <Text tone="muted" style={{ textAlign: 'center' }}>This version no longer works with the school. Update it from the App Store or Google Play.</Text>
    </View>
  );
}

function Gate() {
  const { ready, school, token } = useSession();
  const c = useColors();
  const [tooOld, setTooOld] = useState(false);

  useEffect(() => {
    request<{ minVersion: string }>('/api/app/v1/version')
      .then((v) => setTooOld(!versionAtLeast(APP_VERSION, v.minVersion)))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  if (tooOld) return <UpdateNeeded />;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerTintColor: c.ink, contentStyle: { backgroundColor: c.page } }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Protected guard={!school}>
          <Stack.Screen name="school" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!school && !token}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!school && !!token}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="absence" options={{ presentation: 'modal', title: 'Report an absence' }} />
          <Stack.Screen name="request" options={{ presentation: 'modal', title: 'New request' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <Gate />
      </SessionProvider>
    </QueryClientProvider>
  );
}
