// First screen: the family types the school's code (the one in its address,
// e.g. "stmary"), sees the school's name and logo, and confirms.
import { Image } from 'expo-image';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '@/lib/api';
import { useSession } from '@/lib/session';
import { FALLBACK, onColor, radius, space } from '@/lib/theme';
import type { School } from '@/lib/types';
import { Button, Card, Field, Text } from '@/ui/kit';

export default function ChooseSchool() {
  const { findSchool, chooseSchool } = useSession();
  const [code, setCode] = useState('');
  const [found, setFound] = useState<School | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const c = found?.colors ?? FALLBACK;

  const look = async () => {
    setBusy(true);
    setError(null);
    try {
      setFound(await findSchool(code));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.page }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center', padding: space.xl, gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          <Text size="big" tone="ink">Welcome</Text>
          <Text tone="muted">Type your school's code. You can find it in the school's portal address, after “/s/”.</Text>
        </View>
        {!found ? (
          <Card>
            <Field
              label="School code"
              value={code}
              onChangeText={(t) => { setCode(t); setError(null); }}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="e.g. stmary"
              returnKeyType="go"
              onSubmitEditing={look}
              error={error}
            />
            <Button title="Continue" onPress={look} busy={busy} disabled={!code.trim()} />
          </Card>
        ) : (
          <Card style={{ alignItems: 'center', gap: space.md }}>
            {found.markUrl || found.logoUrl ? (
              <Image source={{ uri: found.markUrl || found.logoUrl }} style={{ width: 96, height: 96 }} contentFit="contain" accessibilityLabel={`${found.name} logo`} />
            ) : (
              <View style={{ width: 72, height: 72, borderRadius: radius.pill, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
                <Text size="big" style={{ color: onColor(c.ink) }}>{found.shortName.slice(0, 1)}</Text>
              </View>
            )}
            <Text size="title" style={{ color: c.ink, textAlign: 'center' }}>{found.name}</Text>
            {found.city ? <Text tone="muted">{[found.city, found.region].filter(Boolean).join(', ')}</Text> : null}
            <View style={{ alignSelf: 'stretch', gap: space.sm }}>
              <Button title="This is my school" onPress={() => chooseSchool(found)} />
              <Button kind="secondary" title="Use another code" onPress={() => setFound(null)} />
            </View>
          </Card>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
