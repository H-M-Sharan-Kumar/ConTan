import '@/lib/i18n';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '@/constants/theme';
import { SessionProvider, useSession } from '@/lib/session';

function Gate() {
  const { ready, onboarded } = useSession();
  const segments = useSegments() as string[];
  const router = useRouter();
  useEffect(() => {
    if (ready && !onboarded && !segments.includes('onboarding')) router.replace('/onboarding');
  }, [ready, onboarded, segments, router]);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="feed/reels" options={{ animation: 'fade', contentStyle: { backgroundColor: '#000' } }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <Gate />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
