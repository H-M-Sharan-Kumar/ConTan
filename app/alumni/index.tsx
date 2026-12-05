import { useRouter } from 'expo-router';
import { Award, BriefcaseBusiness } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EmptyState, FilterTabs, LoadingState, ProfileAvatar, Screen, SearchBar, StackHeader } from '@/components/basics';
import { PILLAR_ICON } from '@/components/cards';
import { Card, Chip, T } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useLoad } from '@/lib/useLoad';
import { getAlumni } from '@/services/api';
import type { Pillar } from '@/services/types';

export default function AlumniList() {
  const { t } = useTranslation();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [pillar, setPillar] = useState<'all' | Pillar>('all');
  const { data, refreshing, reload } = useLoad(getAlumni, []);
  const needle = q.trim().toLowerCase();
  const list = (data ?? []).filter((a) => (pillar === 'all' || a.pillars.includes(pillar))
    && (!needle || [a.full_name, a.current_company ?? '', a.branch_name].some((s) => s.toLowerCase().includes(needle))));

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title={t('alumni.title')} />
      <Screen refreshing={refreshing} onRefresh={reload}>
        <T v="callout" color={colors.textSecondary}>{t('alumni.subtitle')}</T>
        <SearchBar value={q} onChangeText={setQ} placeholder={t('alumni.searchHint')} />
        <FilterTabs scroll value={pillar} onChange={setPillar}
          options={[{ key: 'all', label: t('events.all') }, ...(['academic', 'hackathon', 'sports'] as const).map((k) => ({ key: k, label: t(`leaderboard.${k}`) }))]} />
        {!data ? <LoadingState /> : list.length === 0
          ? <EmptyState icon={<Award size={28} color={colors.primary} />} title={t('alumni.empty')} body={t('alumni.emptyBody')} />
          : list.map((a) => (
            <Card key={a.id} onPress={() => router.push(`/alumni/${a.id}`)} label={a.full_name} style={{ gap: space.md }}>
              <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
                <ProfileAvatar name={a.full_name} url={a.avatar_url} size={56} ring={colors.gold} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="headline">{a.full_name}</T>
                  <T v="footnote" color={colors.textSecondary}>{a.branch_name} · {t('alumni.batch', { year: a.batch })}</T>
                  {a.current_company && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <BriefcaseBusiness size={14} color={colors.textSecondary} />
                      <T v="footnote" color={colors.textSecondary} numberOfLines={1}>{t('alumni.works', { job: a.current_job, company: a.current_company })}</T>
                    </View>
                  )}
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {a.pillars.map((p) => {
                  const Icon = PILLAR_ICON[p];
                  return <Chip key={p} tone="primary" label={t(`leaderboard.${p}`)} icon={<Icon size={12} color={colors.primary} />} />;
                })}
              </View>
              {a.top_achievements[0] && <T v="callout" color={colors.text} numberOfLines={1}>★ {a.top_achievements[0].event_name}</T>}
            </Card>
          ))}
      </Screen>
    </View>
  );
}
