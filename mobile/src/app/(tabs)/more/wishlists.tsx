// Teacher wishlists: each teacher's list in their online store.
import { Stack } from 'expo-router';

import { openUrl } from '@/lib/links';
import { useWishlists } from '@/lib/queries';
import { space } from '@/lib/theme';
import { Card, Empty, ErrorBox, Loading, Row, Screen, Section, Text } from '@/ui/kit';

export default function WishlistsScreen() {
  const q = useWishlists();
  const groups = q.data ? [...q.data.groups, { key: '', label: 'Other' }] : [];
  return (
    <>
      <Stack.Screen options={{ title: q.data?.title || 'Teacher wishlists', headerLargeTitle: false }} />
      {q.isPending ? <Loading /> : (
        <Screen onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
          {q.error ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : null}
          {q.data?.lead ? <Text tone="muted">{q.data.lead}</Text> : null}
          {q.data && !q.data.wishlists.length ? <Empty text="No wishlists yet." /> : null}
          {groups.map((g) => {
            const list = q.data!.wishlists.filter((w) => w.group === g.key || (g.key === '' && !q.data!.groups.some((x) => x.key === w.group)));
            if (!list.length) return null;
            return (
              <Section key={g.key || 'other'} title={g.label}>
                <Card style={{ paddingVertical: space.xs }}>
                  {list.map((w, i) => (
                    <Row key={w.id} first={i === 0} title={w.name} detail={w.classText || undefined} onPress={w.storeUrl ? () => openUrl(w.storeUrl) : undefined} />
                  ))}
                </Card>
              </Section>
            );
          })}
        </Screen>
      )}
    </>
  );
}
