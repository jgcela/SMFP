// On the web (and the iPhone's Safari) the tabs are a bar at the bottom of the
// screen, like on the phones: five top-level sections, each with icon and label,
// the current one highlighted in the school's colours.
import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import { useColors } from '@/lib/theme';

type WebIcon = NonNullable<Exclude<SymbolViewProps['name'], string>['web']>;

const TABS: { name: string; title: string; icon: WebIcon }[] = [
  { name: 'home', title: 'Home', icon: 'home' },
  { name: 'calendar', title: 'Calendar', icon: 'calendar_month' },
  { name: 'documents', title: 'Docs', icon: 'description' },
  { name: 'family', title: 'My family', icon: 'family_restroom' },
  { name: 'more', title: 'More', icon: 'more_horiz' },
];

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.ink,
        tabBarInactiveTintColor: c.muted,
        tabBarActiveBackgroundColor: c.soft,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, height: 64 },
        tabBarItemStyle: { borderRadius: 16, overflow: 'hidden', margin: 4, minHeight: 48 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarAccessibilityLabel: t.title,
            tabBarIcon: ({ color }) => <SymbolView name={{ web: t.icon }} tintColor={color} size={24} />,
          }}
        />
      ))}
    </Tabs>
  );
}
