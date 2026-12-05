import { useRouter } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';
import { EmptyState, FilterTabs, LoadingState, Screen } from '@/components/basics';
import { EventCard } from '@/components/cards';
import { colors } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getEvents, setInterest } from '@/services/api';
import type { CampusEvent } from '@/services/types';

export default function Events() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useSession();
  const [tab, setTab] = useState<'live' | 'past'>('live');
  const [type, setType] = useState<'all' | 'hackathon' | 'sports'>('all');
  const [busy, setBusy] = useState<string | null>(null);
  const { data, setData, refreshing, reload } = useLoad(() => getEvents(tab === 'past'), [tab]);
  const list = (data ?? []).filter((e) => type === 'all' || e.type === type);

  async function toggle(e: CampusEvent) {
    if (!user) return router.push('/login');
    setBusy(e.id);
    try {
      await setInterest(e, !e.interested);
      setData((data ?? []).map((x) => (x.id === e.id ? { ...x, interested: !e.interested, interested_count: x.interested_count + (e.interested ? -1 : 1) } : x)));
      if (!e.interested) Linking.openURL(e.url).catch(() => {}); // registration happens on the organiser's site
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <FilterTabs value={tab} onChange={setTab} options={[{ key: 'live', label: t('events.live') }, { key: 'past', label: t('events.past') }]} />
      <FilterTabs scroll value={type} onChange={setType} options={[{ key: 'all', label: t('events.all') }, { key: 'hackathon', label: t('events.hackathons') }, { key: 'sports', label: t('events.sports') }]} />
      {!data ? <LoadingState /> : list.length === 0
        ? <EmptyState icon={<CalendarDays size={28} color={colors.primary} />} title={t('events.empty')} body={t('events.emptyBody')} />
        : list.map((e) => <EventCard key={e.id} e={e} busy={busy === e.id} onToggle={() => toggle(e)} />)}
    </Screen>
  );
}
