// My family: the children the school linked to this account, the buttons to
// report an absence or make a request, and what the family sent this year with
// the school's answer.
import { router } from 'expo-router';
import { View } from 'react-native';

import { useMyFamily } from '@/lib/queries';
import { space } from '@/lib/theme';
import { Button, Card, Empty, ErrorBox, Loading, Pill, Screen, Section, Text } from '@/ui/kit';

const STATUS_COLOR: Record<string, { bg: string; fg: string }> = {
  received: { bg: '#EEF2FF', fg: '#3730A3' },
  in_progress: { bg: '#FEF3C7', fg: '#92400E' },
  resolved: { bg: '#DCFCE7', fg: '#166534' },
};

export default function FamilyScreen() {
  const q = useMyFamily();
  if (q.isPending) return <Loading />;
  const f = q.data;
  return (
    <Screen onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      {q.error ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : null}
      {f ? (
        <>
          <View style={{ gap: space.sm }}>
            <Button title="Report an absence" onPress={() => router.push('/absence')} disabled={!f.children.length} />
            <Button kind="secondary" title="New request to the school" onPress={() => router.push('/request')} />
          </View>
          <Section title="Children">
            {f.children.length ? (
              f.children.map((ch) => (
                <Card key={ch.id}>
                  <Text tone="ink" bold>{ch.name}</Text>
                  <Text size="small" tone="muted">{[ch.grade, ch.teacher].filter(Boolean).join(' · ') || ' '}</Text>
                </Card>
              ))
            ) : (
              <Empty text="The school has not linked any children to your account yet. Contact the school office." />
            )}
          </Section>
          <Section title="Sent this year">
            {f.sent.length ? (
              f.sent.map((s) => (
                <Card key={s.id}>
                  <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                    <Pill label={s.statusLabel} bg={STATUS_COLOR[s.status]?.bg} fg={STATUS_COLOR[s.status]?.fg} />
                    <Pill label={`${s.kindLabel}: ${s.categoryLabel}`} />
                  </View>
                  <Text tone="ink" bold>{[s.childName || 'Whole family', s.dates].join(' · ')}</Text>
                  {s.message ? <Text tone="text">{s.message}</Text> : null}
                  <Text size="small" tone="muted">Sent {s.sentAt}{s.changedAt ? ` · updated ${s.changedAt}` : ''}</Text>
                </Card>
              ))
            ) : (
              <Empty text="Nothing sent this year." />
            )}
          </Section>
          <Section title="Family details">
            <Card>
              <Text tone="ink" bold>{f.family.parentNames || f.family.name}</Text>
              <Text tone="muted">{f.family.email}</Text>
              {f.family.phone ? <Text tone="muted">{f.family.phone}</Text> : null}
              {f.family.contact2Name ? <Text tone="muted">Second adult: {[f.family.contact2Name, f.family.contact2Relation, f.family.contact2Phone].filter(Boolean).join(' · ')}</Text> : null}
              <Text size="small" tone="muted">To change these details, use My family on the school's website.</Text>
            </Card>
          </Section>
        </>
      ) : null}
    </Screen>
  );
}
