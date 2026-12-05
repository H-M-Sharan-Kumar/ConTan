import { Tabs } from 'expo-router';
import { AppHeader, BottomNavigation } from '@/components/navigation';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <BottomNavigation {...p} />} screenOptions={{ header: () => <AppHeader /> }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="leaderboard" />
      <Tabs.Screen name="feed" />
      <Tabs.Screen name="events" />
      <Tabs.Screen name="teams" />
    </Tabs>
  );
}
