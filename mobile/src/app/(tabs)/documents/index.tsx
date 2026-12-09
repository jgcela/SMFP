// Family documents by group, with a search box.
import { useState } from 'react';

import { openLink } from '@/lib/links';
import { useDocuments } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { space } from '@/lib/theme';
import { Card, Empty, ErrorBox, Field, Loading, Row, Screen, Section, Text } from '@/ui/kit';

export default function DocumentsScreen() {
  const q = useDocuments();
  const { call } = useSession();
  const [find, setFind] = useState('');
  if (q.isPending) return <Loading />;
  const f = find.trim().toLowerCase();
  const groups = (q.data?.groups ?? [])
    .map((g) => ({ ...g, items: g.items.filter((d) => !f || `${d.title} ${d.description} ${g.name}`.toLowerCase().includes(f)) }))
    .filter((g) => g.items.length);
  return (
    <Screen onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      {q.error ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : null}
      <Field label="Search documents" value={find} onChangeText={setFind} placeholder="e.g. lunch, handbook" autoCorrect={false} clearButtonMode="while-editing" />
      {groups.length ? groups.map((g) => (
        <Section key={g.key} title={g.name}>
          {g.description && !f ? <Text tone="muted">{g.description}</Text> : null}
          <Card style={{ paddingVertical: space.xs }}>
            {g.items.map((d, i) => (
              <Row key={`${d.title}-${i}`} first={i === 0} title={d.title} detail={[d.description, d.meta].filter(Boolean).join(' · ') || undefined} onPress={() => openLink(d.link, call)} />
            ))}
          </Card>
        </Section>
      )) : q.data ? <Empty text={f ? 'No document matches your search.' : 'The school has not added documents yet.'} /> : null}
    </Screen>
  );
}
