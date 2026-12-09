// Home: the school's notice of today (or the next day without school), the
// next two weeks, the most used documents and the quick links.
import { View } from 'react-native';

import { longDate, range } from '@/lib/dates';
import { openLink } from '@/lib/links';
import { useHome } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { radius, space, useColors } from '@/lib/theme';
import { EventRow } from '@/ui/event-row';
import { Card, Empty, ErrorBox, Loading, Row, Screen, Section, Text } from '@/ui/kit';

export default function HomeScreen() {
  const { school, family, call } = useSession();
  const q = useHome();
  const c = useColors();
  if (q.isPending) return <Loading />;
  const h = q.data;
  return (
    <Screen onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <View style={{ gap: 2 }}>
        <Text size="small" tone="muted" bold style={{ letterSpacing: 1 }}>{school?.shortName.toUpperCase()}</Text>
        <Text tone="muted">{h ? longDate(h.today) : ''}{family ? ` · ${family.name}` : ''}</Text>
      </View>
      {q.error ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : null}
      {h?.alert ? (
        <Card onPress={h.alert.link ? () => openLink(h.alert?.link, call) : undefined} style={{ backgroundColor: c.ink, borderColor: c.ink }} label={h.alert.message}>
          <Text size="small" bold style={{ color: c.onInk, opacity: 0.85 }}>{h.alert.kind === 'no-school' && h.alert.date ? `NO SCHOOL · ${range(h.alert.date, h.alert.endDate).toUpperCase()}` : 'NOTICE'}</Text>
          <Text size="title" style={{ color: c.onInk }}>{h.alert.message}</Text>
          {h.alert.link && h.alert.linkLabel ? <Text bold style={{ color: c.onInk, textDecorationLine: 'underline' }}>{h.alert.linkLabel}</Text> : null}
        </Card>
      ) : null}
      {h ? (
        <>
          <Section title="Next two weeks">
            {h.upcoming.length ? h.upcoming.map((e, i) => <EventRow key={`${e.date}-${i}`} e={e} />) : <Empty text="Nothing on the calendar for the next two weeks." />}
          </Section>
          {h.popularDocuments.length ? (
            <Section title="Most used">
              <Card style={{ paddingVertical: space.xs }}>
                {h.popularDocuments.map((d, i) => <Row key={`${d.title}-${i}`} first={i === 0} title={d.title} detail={d.meta || undefined} onPress={() => openLink(d.link, call)} />)}
              </Card>
            </Section>
          ) : null}
          {h.quickLinks.length ? (
            <Section title="Quick links">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {h.quickLinks.map((l, i) => (
                  <Card key={`${l.label}-${i}`} onPress={() => openLink(l.link, call)} label={l.label} style={{ paddingVertical: space.sm, paddingHorizontal: space.lg, borderRadius: radius.pill }}>
                    <Text tone="ink" bold>{l.label}</Text>
                  </Card>
                ))}
              </View>
            </Section>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
