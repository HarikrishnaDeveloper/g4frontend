import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UI } from '@/constants/ui';
import { useStore } from '@/lib/store';

export default function TabsLayout() {
  // A fixed height stops the tab bar adding the bottom inset itself.
  const { bottom } = useSafeAreaInsets();
  const { onboarded } = useStore();
  if (!onboarded) return <Redirect href="/welcome" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: UI.accent,
        tabBarInactiveTintColor: UI.grey,
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: UI.border,
          backgroundColor: UI.bg,
          height: 68 + bottom,
          paddingBottom: 8 + bottom,
          paddingTop: 6,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Practice',
          tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'book' : 'book-outline'} size={22} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="previous-year"
        options={{
          title: 'Previous Year',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'document-text' : 'document-text-outline'} size={22} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: 'Leaderboard',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'trophy' : 'trophy-outline'} size={22} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}
