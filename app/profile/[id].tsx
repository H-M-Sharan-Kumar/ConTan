import { useLocalSearchParams, useRouter } from 'expo-router';
import { Link as LinkIcon, Trophy, UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';
import { EmptyState, Footer, LoadingState, Screen, StackHeader } from '@/components/basics';
import { AchievementCard, StudentProfileHeader } from '@/components/cards';
import { Card, Chip, SecondaryButton, SectionHeader, T } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getAchievements, getProfile, getRank } from '@/services/api';

export default function PublicProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useSession();
  const { data } = useLoad(async () => {
    const [p, wins, rank] = await Promise.all([getProfile(id), getAchievements(id, true), getRank(id)]);
    return { p, wins, rank };
  }, [id]);

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title={t('common.profile')} />
      {!data ? <LoadingState /> : !data.p ? (
        <EmptyState icon={<UserRound size={28} color={colors.primary} />} title="Profile not found" body="This student may have left or the link is wrong." />
      ) : (
        <Screen>
          <StudentProfileHeader p={data.p} stats={[
            { label: t('profile.rankOverall'), value: data.rank?.overall_rank ? `#${data.rank.overall_rank}` : '—' },
            { label: t('profile.score'), value: data.rank ? String(Math.round(data.rank.overall_score)) : '—' },
            { label: t('profile.wins'), value: String(data.wins.length) },
          ]} />
          {user?.id === id && <SecondaryButton label={t('profile.edit')} onPress={() => router.push('/me')} />}
          {data.p.skills.length > 0 && (
            <>
              <SectionHeader title={t('profile.skills')} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{data.p.skills.map((s) => <Chip key={s} tone="primary" label={s} />)}</View>
            </>
          )}
          {(data.p.github_url || data.p.linkedin_url) && (
            <>
              <SectionHeader title={t('profile.links')} />
              <Card style={{ paddingVertical: space.xs }}>
                {[['GitHub', data.p.github_url], ['LinkedIn', data.p.linkedin_url]].filter(([, u]) => u).map(([label, url]) => (
                  <SecondaryButton key={label} label={label!} style={{ backgroundColor: 'transparent', justifyContent: 'flex-start' }}
                    icon={<LinkIcon size={18} color={colors.primary} />} onPress={() => Linking.openURL(url!)} />
                ))}
              </Card>
            </>
          )}
          <SectionHeader title={t('profile.achievements')} />
          {data.wins.length === 0
            ? <EmptyState icon={<Trophy size={28} color={colors.primary} />} title={t('profile.noAchievements')} />
            : data.wins.map((a) => <AchievementCard key={a.id} a={a} showStatus={false} />)}
          <T v="footnote" color={colors.textTertiary} style={{ textAlign: 'center' }}>Only verified achievements are shown.</T>
          <Footer />
        </Screen>
      )}
    </View>
  );
}
