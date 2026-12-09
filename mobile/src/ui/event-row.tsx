// One calendar event: the big date on the left, like the school's panels.
import { View } from 'react-native';

import { dayNum, monShort, range, time12 } from '@/lib/dates';
import { openLink } from '@/lib/links';
import { useSession } from '@/lib/session';
import { space } from '@/lib/theme';
import type { AppEvent, Pill as PillColor } from '@/lib/types';

import { Card, Pill, Text } from './kit';

export function EventRow({ e, color }: { e: AppEvent; color?: PillColor | null }) {
  const { call } = useSession();
  const when = [e.endDate ? range(e.date, e.endDate) : '', time12(e.time)].filter(Boolean).join(' · ');
  return (
    <Card onPress={e.link ? () => openLink(e.link, call) : undefined} label={e.title} style={{ flexDirection: 'row', gap: space.lg, alignItems: 'center' }}>
      <View style={{ width: 52, alignItems: 'center' }} accessibilityElementsHidden importantForAccessibility="no">
        <Text size="small" tone="muted" bold>{monShort(e.date)}</Text>
        <Text size="big" tone="ink">{dayNum(e.date)}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Pill label={e.categoryLabel} bg={color?.bg} fg={color?.fg} />
        <Text tone="ink" bold>{e.title}</Text>
        {when ? <Text size="small" tone="muted">{when}</Text> : null}
        {e.details ? <Text size="small" tone="muted">{e.details}</Text> : null}
        {e.link ? <Text size="small" tone="link">More information</Text> : null}
      </View>
    </Card>
  );
}
