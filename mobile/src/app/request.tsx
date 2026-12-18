// A request to the school: early pick-up, transportation change, meeting...
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ApiError } from '@/lib/api';
import { useMyFamily } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { Button, Choices, ErrorBox, Field, Loading, Screen, Text } from '@/ui/kit';
import { DateField } from '@/ui/date-field';

export default function Request() {
  const q = useMyFamily();
  const { call } = useSession();
  const qc = useQueryClient();
  const [type, setType] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [childId, setChildId] = useState<number>(0);
  const [message, setMessage] = useState('');
  const [err, setErr] = useState<ApiError | null>(null);
  const send = useMutation({
    mutationFn: (body: unknown) => call<{ message: string }>('family/requests', { method: 'POST', body }),
    onSuccess: (r) => {
      qc.invalidateQueries();
      Alert.alert('Sent', r.message);
      router.back();
    },
    onError: (e) => setErr(e instanceof ApiError ? e : null),
  });
  if (q.isPending) return <Loading />;
  if (!q.data) return <Screen><ErrorBox error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const f = q.data;
  const day = date ?? f.today;
  const fieldErr = (name: string) => (err?.field === name ? err.message : null);
  return (
    <Screen>
      <Choices label="Type of request" options={f.choices.requestTypes} value={type} onChange={setType} error={fieldErr('type')} />
      <DateField label="Day" value={day} min={f.today} onChange={setDate} error={fieldErr('date')} />
      <Choices label="For" options={[{ key: 0, label: 'Whole family' }, ...f.children.map((c) => ({ key: c.id, label: c.name }))]} value={childId} onChange={setChildId} error={fieldErr('childId')} />
      <Field label="Message for the school" value={message} onChangeText={setMessage} multiline maxLength={1000} style={{ minHeight: 110, textAlignVertical: 'top' }} error={fieldErr('message')} />
      {err && !err.field ? <Text tone="danger">{err.message}</Text> : null}
      <Button title="Send to the school" busy={send.isPending} onPress={() => { setErr(null); send.mutate({ type, date: day, childId: childId || undefined, message }); }} />
    </Screen>
  );
}
