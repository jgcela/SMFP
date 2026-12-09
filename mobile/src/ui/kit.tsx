// The building blocks of every screen, in the look of the school's panels:
// light background, white rounded cards, the school's navy for titles and ONE
// main button per screen in the school's accent colour.
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';

import { ApiError } from '@/lib/api';
import { radius, space, useColors } from '@/lib/theme';

type Tone = 'text' | 'muted' | 'ink' | 'link' | 'danger';
type Size = 'small' | 'body' | 'title' | 'big';
const SIZES = { small: { fontSize: 13, lineHeight: 18 }, body: { fontSize: 16, lineHeight: 22 }, title: { fontSize: 19, lineHeight: 25, fontWeight: '700' as const }, big: { fontSize: 28, lineHeight: 34, fontWeight: '800' as const } };

export function Text({ tone = 'text', size = 'body', bold, style, ...rest }: TextProps & { tone?: Tone; size?: Size; bold?: boolean }) {
  const c = useColors();
  const color = tone === 'danger' ? '#B42318' : c[tone];
  return <RNText maxFontSizeMultiplier={1.8} style={[SIZES[size], { color }, bold && { fontWeight: '700' }, style]} {...rest} />;
}

export function Screen({ children, onRefresh, refreshing }: { children: ReactNode; onRefresh?: () => void; refreshing?: boolean }) {
  const c = useColors();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.page }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2 }}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.ink} /> : undefined}>
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, onPress, label }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; label?: string }) {
  const c = useColors();
  const box: ViewStyle = { backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg, gap: space.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line };
  if (!onPress) return <View style={[box, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [box, style, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text size="title" tone="ink" accessibilityRole="header">{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Button({ title, onPress, kind = 'primary', busy, disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger'; busy?: boolean; disabled?: boolean }) {
  const c = useColors();
  const bg = kind === 'primary' ? c.accent : c.surface;
  const fg = kind === 'primary' ? c.onAccent : kind === 'danger' ? '#B42318' : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        { minHeight: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl, backgroundColor: bg },
        kind !== 'primary' && { borderWidth: 1, borderColor: c.line },
        (pressed || disabled) && { opacity: 0.6 },
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : <RNText style={{ color: fg, fontSize: 16, fontWeight: '700' }}>{title}</RNText>}
    </Pressable>
  );
}

export function Field({ label, error, ...rest }: TextInputProps & { label: string; error?: string | null }) {
  const c = useColors();
  return (
    <View style={{ gap: space.xs }}>
      <Text size="small" tone="muted" bold>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={{ minHeight: 48, borderRadius: radius.field, borderWidth: 1, borderColor: error ? '#B42318' : c.line, backgroundColor: c.surface, paddingHorizontal: space.md, paddingVertical: space.sm, fontSize: 16, color: c.text }}
        {...rest}
      />
      {error ? <Text size="small" tone="danger">{error}</Text> : null}
    </View>
  );
}

/** A short list to pick one from (reasons, children, request types). */
export function Choices<T extends string | number>({ label, options, value, onChange, error }: { label: string; options: { key: T; label: string }[]; value: T | null; onChange: (v: T) => void; error?: string | null }) {
  const c = useColors();
  return (
    <View style={{ gap: space.xs }}>
      <Text size="small" tone="muted" bold>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }} accessibilityRole="radiogroup">
        {options.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={String(o.key)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onChange(o.key)}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.soft : c.surface }}>
              <Text tone="ink" bold={on}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text size="small" tone="danger">{error}</Text> : null}
    </View>
  );
}

export function Pill({ label, bg, fg }: { label: string; bg?: string; fg?: string }) {
  const c = useColors();
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: bg ?? c.soft }}>
      <RNText style={{ color: fg ?? c.ink, fontSize: 12, fontWeight: '700' }}>{label}</RNText>
    </View>
  );
}

export function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, backgroundColor: c.page }}>
      <ActivityIndicator color={c.ink} />
    </View>
  );
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof ApiError ? error.message : 'Something went wrong.';
  return (
    <Card>
      <Text tone="danger">{msg}</Text>
      {onRetry ? <Button kind="secondary" title="Try again" onPress={onRetry} /> : null}
    </Card>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <Card>
      <Text tone="muted">{text}</Text>
    </Card>
  );
}

/** A row that opens something: title, optional detail, chevron. */
export function Row({ title, detail, onPress, first }: { title: string; detail?: string; onPress?: () => void; first?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      style={({ pressed }) => [{ paddingVertical: space.md, gap: 2, flexDirection: 'row', alignItems: 'center' }, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text tone="ink" bold>{title}</Text>
        {detail ? <Text size="small" tone="muted">{detail}</Text> : null}
      </View>
      {onPress ? <Text tone="muted" size="title">›</Text> : null}
    </Pressable>
  );
}
