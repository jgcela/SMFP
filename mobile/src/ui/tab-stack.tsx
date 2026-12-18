// Each tab keeps its own stack of screens with a large title.
import { Stack } from 'expo-router';

import { useColors } from '@/lib/theme';

export function TabStack({ title }: { title: string }) {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        headerTintColor: c.ink,
        headerLargeTitle: true,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: c.page },
        headerLargeStyle: { backgroundColor: c.page },
        headerTitleStyle: { color: c.ink },
        headerLargeTitleStyle: { color: c.ink },
        contentStyle: { backgroundColor: c.page },
      }}>
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
