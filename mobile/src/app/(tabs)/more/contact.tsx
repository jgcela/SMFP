// Contact: call or write to the office, see the hours and the address, and the
// school's other links (parish website, FACTS...).
import { Stack } from 'expo-router';

import { openLink, openUrl } from '@/lib/links';
import { useContact } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { space } from '@/lib/theme';
import { Button, Card, ErrorBox, Loading, Row, Screen, Section, Text } from '@/ui/kit';

export default function ContactScreen() {
  const q = useContact();
  const { call } = useSession();
  const o = q.data?.office;
  return (
    <>
      <Stack.Screen options={{ title: 'Contact', headerLargeTitle: false }} />
      {q.isPending ? <Loading /> : (
        <Screen onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
          {q.error ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : null}
          {o ? (
            <Card>
              <Text size="title" tone="ink">{o.name}</Text>
              {o.hours ? <Text tone="muted">Office hours: {o.hours}</Text> : null}
              {o.address ? <Text tone="muted">{o.address}</Text> : null}
              {o.phoneHref ? <Button title={`Call ${o.phone}`} onPress={() => openUrl(o.phoneHref)} /> : null}
              {o.email ? <Button kind="secondary" title={`Email ${o.email}`} onPress={() => openUrl(`mailto:${o.email}`)} /> : null}
              {o.mapsUrl ? <Button kind="secondary" title="Open in Maps" onPress={() => openUrl(o.mapsUrl)} /> : null}
            </Card>
          ) : null}
          {q.data?.people.length ? (
            <Section title="Who to write to">
              <Card style={{ paddingVertical: space.xs }}>
                {q.data.people.map((p, i) => (
                  <Row key={i} first={i === 0} title={p.name} detail={[p.role, p.email].filter(Boolean).join(' · ')} onPress={p.email ? () => openUrl(`mailto:${p.email}`) : undefined} />
                ))}
              </Card>
            </Section>
          ) : null}
          {q.data?.links.length ? (
            <Section title="Other links">
              <Card style={{ paddingVertical: space.xs }}>
                {q.data.links.map((l, i) => <Row key={i} first={i === 0} title={l.label} onPress={() => openLink(l.link, call)} />)}
              </Card>
            </Section>
          ) : null}
        </Screen>
      )}
    </>
  );
}
