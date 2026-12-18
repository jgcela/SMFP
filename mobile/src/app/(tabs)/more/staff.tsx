// Staff favorites: the school's staff cards, by team.
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { View } from 'react-native';

import { openUrl } from '@/lib/links';
import { useStaffFavorites } from '@/lib/queries';
import { radius, space, useColors } from '@/lib/theme';
import { Card, Empty, ErrorBox, Loading, Screen, Section, Text } from '@/ui/kit';

export default function StaffScreen() {
  const q = useStaffFavorites();
  const c = useColors();
  const teams = q.data ? [...q.data.teams, { key: '', label: 'Staff' }] : [];
  return (
    <>
      <Stack.Screen options={{ title: q.data?.title || 'Staff favorites', headerLargeTitle: false }} />
      {q.isPending ? <Loading /> : (
        <Screen onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
          {q.error ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : null}
          {q.data?.lead ? <Text tone="muted">{q.data.lead}</Text> : null}
          {q.data && !q.data.staff.length ? <Empty text="The school has not added staff cards yet." /> : null}
          {teams.map((t) => {
            const list = q.data!.staff.filter((s) => s.team === t.key || (t.key === '' && !q.data!.teams.some((x) => x.key === s.team)));
            if (!list.length) return null;
            return (
              <Section key={t.key || 'other'} title={t.label}>
                {list.map((s) => (
                  <Card key={s.id}>
                    <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
                      {s.photoUrl ? (
                        <Image source={{ uri: s.photoUrl }} style={{ width: 64, height: 64, borderRadius: radius.pill, backgroundColor: c.soft }} accessibilityLabel={`Photo of ${s.name}`} />
                      ) : (
                        <View style={{ width: 64, height: 64, borderRadius: radius.pill, backgroundColor: c.soft }} />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text tone="ink" bold>{s.name}</Text>
                        {s.role ? <Text size="small" tone="muted">{s.role}</Text> : null}
                      </View>
                    </View>
                    {s.favorites.map((f, i) => (
                      <Text key={i}><Text bold>{f.label}: </Text>{f.value}</Text>
                    ))}
                    {s.wishlistUrl ? <Text tone="link" onPress={() => openUrl(s.wishlistUrl)}>Classroom wishlist</Text> : null}
                  </Card>
                ))}
              </Section>
            );
          })}
        </Screen>
      )}
    </>
  );
}
