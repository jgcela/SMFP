// Volunteer opportunities: spots left, and sign up or cancel in one tap.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { Alert, View } from 'react-native';

import { ApiError } from '@/lib/api';
import { openLink, openUrl } from '@/lib/links';
import { useVolunteer } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { space } from '@/lib/theme';
import { Button, Card, Empty, ErrorBox, Loading, Pill, Screen, Text } from '@/ui/kit';

export default function VolunteerScreen() {
  const q = useVolunteer();
  const { call } = useSession();
  const qc = useQueryClient();
  const change = useMutation({
    mutationFn: ({ id, join }: { id: number; join: boolean }) => call<{ message: string }>(`volunteer/${id}`, { method: join ? 'POST' : 'DELETE' }),
    onSuccess: (r) => {
      qc.invalidateQueries();
      Alert.alert('Volunteer', r.message);
    },
    onError: (e) => {
      qc.invalidateQueries();
      Alert.alert('Volunteer', e instanceof ApiError ? e.message : 'Something went wrong.');
    },
  });
  return (
    <>
      <Stack.Screen options={{ title: q.data?.title || 'Volunteer', headerLargeTitle: false }} />
      {q.isPending ? <Loading /> : (
        <Screen onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
          {q.error ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : null}
          {q.data?.lead ? <Text tone="muted">{q.data.lead}</Text> : null}
          {q.data && !q.data.opportunities.length ? <Empty text="No volunteer opportunities right now." /> : null}
          {q.data?.opportunities.map((o) => (
            <Card key={o.id}>
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                {o.signedUp ? <Pill label="You're signed up" bg="#DCFCE7" fg="#166534" /> : null}
                {o.spotsLeft !== null ? <Pill label={o.spotsLeft ? `${o.spotsLeft} spot${o.spotsLeft === 1 ? '' : 's'} left` : 'Full'} /> : null}
              </View>
              <Text size="title" tone="ink">{o.title}</Text>
              {o.when ? <Text tone="muted">{o.when}</Text> : null}
              {o.location ? <Text tone="muted">{o.location}</Text> : null}
              {o.description ? <Text>{o.description}</Text> : null}
              {o.who ? <Text size="small" tone="muted">Who: {o.who}</Text> : null}
              {o.contact.name || o.contact.email ? <Text size="small" tone="muted">Contact: {[o.contact.name, o.contact.email, o.contact.phone].filter(Boolean).join(' · ')}</Text> : null}
              {o.links.map((l, i) => <Text key={i} tone="link" onPress={() => openLink(l.link, call)}>{l.label}</Text>)}
              {o.flyerUrl ? <Text tone="link" onPress={() => openUrl(o.flyerUrl)}>View flyer</Text> : null}
              {o.signedUp ? (
                <Button kind="secondary" title="Cancel my sign-up" busy={change.isPending && change.variables?.id === o.id} onPress={() => change.mutate({ id: o.id, join: false })} />
              ) : o.canSignUp && o.spotsLeft !== 0 ? (
                <Button title="Sign up" busy={change.isPending && change.variables?.id === o.id} onPress={() => change.mutate({ id: o.id, join: true })} />
              ) : null}
            </Card>
          ))}
        </Screen>
      )}
    </>
  );
}
