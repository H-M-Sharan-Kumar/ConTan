import { Users } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState, FilterTabs, LoadingState, Screen, SearchBar } from '@/components/basics';
import { TeamCard } from '@/components/cards';
import { colors } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getTeams } from '@/services/api';

export default function Teams() {
  const { t } = useTranslation();
  const { user } = useSession();
  const [tab, setTab] = useState<'open' | 'mine'>('open');
  const [q, setQ] = useState('');
  const { data, refreshing, reload } = useLoad(getTeams, []);
  const needle = q.trim().toLowerCase();
  const list = (data ?? [])
    .filter((x) => (tab === 'mine' ? x.members.some((m) => m.user_id === user?.id) : x.status === 'open'))
    .filter((x) => !needle || [x.title, x.event_title, ...x.skills_needed].some((s) => s.toLowerCase().includes(needle)));

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <FilterTabs value={tab} onChange={setTab} options={[{ key: 'open', label: t('teams.open') }, { key: 'mine', label: t('teams.mine') }]} />
      <SearchBar value={q} onChangeText={setQ} placeholder="Search teams, events or skills" />
      {!data ? <LoadingState /> : list.length === 0
        ? <EmptyState icon={<Users size={28} color={colors.primary} />} title={t('teams.empty')} body={t('teams.emptyBody')} />
        : list.map((x) => <TeamCard key={x.id} team={x} />)}
    </Screen>
  );
}
