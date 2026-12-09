// Report an absence: which child, from and to which day, the reason, a note.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ApiError } from '@/lib/api';
import { useMyFamily } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { Button, Choices, ErrorBox, Field, Loading, Screen, Text } from '@/ui/kit';
import { DateField } from '@/ui/date-field';

export default function Absence() {
  const q = useMyFamily();
  const { call } = useSession();
  const qc = useQueryClient();
  const [childId, setChildId] = useState<number | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [err, setErr] = useState<ApiError | null>(null);
  const send = useMutation({
    mutationFn: (body: unknown) => call<{ message: string }>('family/absences', { method: 'POST', body }),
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
  const kids = f.children.map((c) => ({ key: c.id, label: c.name }));
  const child = childId ?? (kids.length === 1 ? kids[0].key : null);
  const day1 = from ?? f.today;
  const day2 = to && to >= day1 ? to : day1;
  const fieldErr = (name: string) => (err?.field === name ? err.message : null);
  return (
    <Screen>
      <Choices label="Child" options={kids} value={child} onChange={setChildId} error={fieldErr('childId')} />
      <DateField label="First day absent" value={day1} min={f.today} onChange={setFrom} error={fieldErr('dateFrom')} />
      <DateField label="Last day absent" value={day2} min={day1} onChange={setTo} />
      <Choices label="Reason" options={f.choices.absenceReasons} value={reason} onChange={setReason} error={fieldErr('reason')} />
      <Field label={reason === 'other' ? 'Note (required)' : 'Note (optional)'} value={note} onChangeText={setNote} multiline maxLength={1000} style={{ minHeight: 90, textAlignVertical: 'top' }} error={fieldErr('note')} />
      {err && !err.field ? <Text tone="danger">{err.message}</Text> : null}
      <Button title="Send to the school" busy={send.isPending} onPress={() => { setErr(null); send.mutate({ childId: child, dateFrom: day1, dateTo: day2, reason, note }); }} />
    </Screen>
  );
}
