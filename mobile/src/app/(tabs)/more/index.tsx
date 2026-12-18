// More: the school's other sections (only those it uses), contact, and the account.
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { APP_VERSION } from '@/lib/api';
import { useMe } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { space } from '@/lib/theme';
import { Button, Card, Row, Screen, Section, Text } from '@/ui/kit';

export default function More() {
  const { school, family, signOut, chooseSchool } = useSession();
  const me = useMe();
  const on = (m: string) => me.data?.school.modules.includes(m) ?? false;
  const items = [
    on('volunteer') && { title: 'Volunteer', detail: 'Opportunities to help, and sign-ups', href: '/more/volunteer' as const },
    on('staff_favorites') && { title: 'Staff favorites', detail: "Get to know the school's staff", href: '/more/staff' as const },
    on('wishlists') && { title: 'Teacher wishlists', detail: 'What the classrooms need', href: '/more/wishlists' as const },
    { title: 'Contact the school', detail: 'Office phone, email and hours', href: '/more/contact' as const },
  ].filter(Boolean) as { title: string; detail: string; href: '/more/volunteer' | '/more/staff' | '/more/wishlists' | '/more/contact' }[];
  return (
    <Screen onRefresh={() => me.refetch()} refreshing={me.isRefetching}>
      <Card style={{ paddingVertical: space.xs }}>
        {items.map((it, i) => <Row key={it.href} first={i === 0} title={it.title} detail={it.detail} onPress={() => router.push(it.href)} />)}
      </Card>
      <Section title="Account">
        <Card>
          <Text tone="ink" bold>{family?.name}</Text>
          <Text tone="muted">{family?.email}</Text>
          <Text size="small" tone="muted">{school?.name}{me.data?.school.schoolYear ? ` · ${me.data.school.schoolYear}` : ''}</Text>
        </Card>
        <Button kind="secondary" title="Sign out" onPress={() => Alert.alert('Sign out?', 'You will need your email and password to sign in again.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => signOut() }])} />
        <Button kind="secondary" title="Choose another school" onPress={() => Alert.alert('Choose another school?', 'You will be signed out of this school.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Continue', onPress: () => chooseSchool(null) }])} />
      </Section>
      <Text size="small" tone="muted" style={{ textAlign: 'center' }}>Version {APP_VERSION}</Text>
    </Screen>
  );
}
