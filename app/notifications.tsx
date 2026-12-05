import { useRouter } from 'expo-router';
import { BellOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EmptyState, LoadingState, Screen, StackHeader } from '@/components/basics';
import { NotificationItem } from '@/components/cards';
import { PlainButton } from '@/components/ui';
import { colors } from '@/constants/theme';
import { useRequireUser } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getNotifications, markRead } from '@/services/api';
import type { AppNotification } from '@/services/types';

export default function Notifications() {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useRequireUser();
  const { data, setData, refreshing, reload } = useLoad(() => (user ? getNotifications() : Promise.resolve([])), [user]);
  const unread = (data ?? []).some((n) => !n.is_read);

  async function open(n: AppNotification) {
    setData((data ?? []).map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
    markRead(n.id).catch(() => {});
    if (n.link) router.push(n.link as never);
  }

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title={t('notifications.title')} right={unread && (
        <PlainButton compact label={t('notifications.markAll')} onPress={() => {
          setData((data ?? []).map((x) => ({ ...x, is_read: true })));
          markRead().catch(() => {});
        }} />
      )} />
      <Screen refreshing={refreshing} onRefresh={reload}>
        {!data ? <LoadingState /> : data.length === 0
          ? <EmptyState icon={<BellOff size={28} color={colors.primary} />} title={t('notifications.empty')} body={t('notifications.emptyBody')} />
          : data.map((n) => <NotificationItem key={n.id} n={n} onPress={() => open(n)} />)}
      </Screen>
    </View>
  );
}
