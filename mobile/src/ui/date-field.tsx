// Picking a day: the phone's own date picker; a plain text box on the web.
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, View } from 'react-native';

import { dateOf, isoOf, range } from '@/lib/dates';
import { radius, space, useColors } from '@/lib/theme';

import { Field, Text } from './kit';

export function DateField({ label, value, onChange, min, error }: { label: string; value: string; onChange: (iso: string) => void; min?: string; error?: string | null }) {
  const c = useColors();
  if (Platform.OS === 'web') return <Field label={`${label} (YYYY-MM-DD)`} value={value} onChangeText={onChange} error={error} />;
  const minimumDate = min ? dateOf(min) : undefined;
  const box = { minHeight: 48, borderRadius: radius.field, borderWidth: 1, borderColor: error ? '#B42318' : c.line, backgroundColor: c.surface, paddingHorizontal: space.md, justifyContent: 'center' as const };
  return (
    <View style={{ gap: space.xs }}>
      <Text size="small" tone="muted" bold>{label}</Text>
      {Platform.OS === 'ios' ? (
        <View style={[box, { alignItems: 'flex-start' }]}>
          <DateTimePicker value={dateOf(value)} mode="date" display="compact" minimumDate={minimumDate} accentColor={c.ink} onChange={(_, d) => d && onChange(isoOf(d))} accessibilityLabel={label} />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${range(value)}`}
          style={box}
          onPress={() => DateTimePickerAndroid.open({ value: dateOf(value), mode: 'date', minimumDate, onChange: (e, d) => e.type === 'set' && d && onChange(isoOf(d)) })}>
          <Text tone="ink">{range(value)}</Text>
        </Pressable>
      )}
      {error ? <Text size="small" tone="danger">{error}</Text> : null}
    </View>
  );
}
