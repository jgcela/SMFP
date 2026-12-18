// The school's calendar, by month, from today on (past events behind a button).
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { isoOf, monthTitle } from '@/lib/dates';
import { openUrl } from '@/lib/links';
import { useCalendar } from '@/lib/queries';
import { space } from '@/lib/theme';
import type { AppEvent } from '@/lib/types';
import { EventRow } from '@/ui/event-row';
import { Button, Choices, Empty, ErrorBox, Loading, Screen, Section } from '@/ui/kit';

export default function CalendarScreen() {
  const q = useCalendar();
  const [showPast, setShowPast] = useState(false);
  const [cat, setCat] = useState<string>('all');
  const today = isoOf(new Date());

  const months = useMemo(() => {
    const list = (q.data?.events ?? []).filter((e) => (showPast || (e.endDate ?? e.date) >= today) && (cat === 'all' || e.category === cat));
    const m = new Map<string, AppEvent[]>();
    for (const e of list) {
      const k = e.date.slice(0, 7);
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return [...m.entries()];
  }, [q.data, showPast, cat, today]);

  if (q.isPending) return <Loading />;
  const colors = new Map((q.data?.categories ?? []).map((x) => [x.key, x.color]));
  const used = new Set((q.data?.events ?? []).map((e) => e.category));
  return (
    <Screen onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      {q.error ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : null}
      {q.data ? (
        <>
          <Choices label="Show" value={cat} onChange={setCat} options={[{ key: 'all', label: 'All' }, ...q.data.categories.filter((x) => used.has(x.key)).map((x) => ({ key: x.key, label: x.label }))]} />
          {months.length ? months.map(([k, list]) => (
            <Section key={k} title={monthTitle(`${k}-01`)}>
              {list.map((e, i) => <EventRow key={`${e.date}-${i}`} e={e} color={colors.get(e.category)} />)}
            </Section>
          )) : <Empty text="No events to show." />}
          <View style={{ gap: space.sm }}>
            <Button kind="secondary" title={showPast ? 'Hide past events' : 'Show past events'} onPress={() => setShowPast((v) => !v)} />
            {q.data.pdf ? <Button kind="secondary" title={q.data.pdf.label} onPress={() => openUrl(q.data.pdf!.url)} /> : null}
          </View>
        </>
      ) : null}
    </Screen>
  );
}
