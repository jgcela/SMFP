// Family sign-in with the same email and password as the school's website.
import { Image } from 'expo-image';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, SERVER } from '@/lib/api';
import { openUrl } from '@/lib/links';
import { useSession } from '@/lib/session';
import { space, useColors } from '@/lib/theme';
import { Button, Card, Field, Text } from '@/ui/kit';

export default function SignIn() {
  const { school, signIn, chooseSchool } = useSession();
  const c = useColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!school) return null;

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.page }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.xl }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', gap: space.sm }}>
            {school.markUrl || school.logoUrl ? (
              <Image source={{ uri: school.markUrl || school.logoUrl }} style={{ width: 80, height: 80 }} contentFit="contain" accessibilityLabel={`${school.name} logo`} />
            ) : null}
            <Text size="small" tone="muted" bold style={{ letterSpacing: 1 }}>{school.shortName.toUpperCase()}</Text>
            <Text size="big" tone="ink">Family sign-in</Text>
          </View>
          <Card>
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="username" />
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" returnKeyType="go" onSubmitEditing={go} />
            {error ? <Text tone="danger">{error}</Text> : null}
            <Button title="Sign in" onPress={go} busy={busy} disabled={!email.trim() || !password} />
          </Card>
          <View style={{ gap: space.sm }}>
            <Button kind="secondary" title="Forgot your password?" onPress={() => openUrl(`${SERVER}/s/${school.slug}/family/forgot-password`)} />
            <Button kind="secondary" title="Create a family account" onPress={() => openUrl(`${SERVER}/s/${school.slug}/family/register`)} />
            <Button kind="secondary" title="Choose another school" onPress={() => chooseSchool(null)} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
