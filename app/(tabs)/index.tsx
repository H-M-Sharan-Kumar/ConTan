import { useRouter } from 'expo-router';
import { Award, CalendarDays, ChevronRight, Film, Upload, Users } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Footer, LoadingState, Screen } from '@/components/basics';
import { LeaderboardItem } from '@/components/cards';
import { FeedPost } from '@/components/media';
import { Card, SectionHeader, T } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { fmtDate } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getEvents, getLeaderboard, getPosts, getRank, getStats, setLike } from '@/services/api';

export default function Home() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useSession();
  const { data, setData, refreshing, reload } = useLoad(async () => {
    const [stats, top, events, posts, rank] = await Promise.all([
      getStats(), getLeaderboard('overall', 'senior'), getEvents(false), getPosts(), user ? getRank(user.id) : null,
    ]);
    return { stats, top: top.slice(0, 3), events: events.slice(0, 2), post: posts[0], rank };
  }, [user]);

  if (!data) return <LoadingState />;
  const tiles = [
    { label: t('home.verifiedWins'), value: data.stats.verified },
    { label: t('home.activeStudents'), value: data.stats.students },
    { label: t('home.openTeams'), value: data.stats.openTeams },
    { label: t('home.upcoming'), value: data.stats.upcoming },
  ];
  const actions = [
    { label: t('home.submit'), Icon: Upload, href: '/submit' },
    { label: t('home.alumni'), Icon: Award, href: '/alumni' },
    { label: t('home.reels'), Icon: Film, href: '/feed/reels' },
    { label: t('tabs.teams'), Icon: Users, href: '/teams' },
  ] as const;

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <View style={st.hero}>
        <T v="title1" color="#fff">{user ? t('home.hello', { name: user.full_name.split(' ')[0] }) : t('home.guest')}</T>
        <T v="callout" color="#DCE7FF">{t('app.tagline')}</T>
        {data.rank && (
          <View style={st.heroStats}>
            <View><T v="caption" color="#DCE7FF">{t('profile.rankOverall')}</T><T v="title2" color="#fff">#{data.rank.overall_rank ?? '—'}</T></View>
            <View><T v="caption" color="#DCE7FF">{t('profile.score')}</T><T v="title2" color="#fff">{Math.round(data.rank.overall_score)}</T></View>
          </View>
        )}
      </View>

      <View style={st.actions}>
        {actions.map(({ label, Icon, href }) => (
          <Pressable key={href} accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(href)} style={st.action}>
            <View style={st.actionIcon}><Icon size={22} color={colors.primary} /></View>
            <T v="caption" color={colors.text} numberOfLines={1}>{label}</T>
          </Pressable>
        ))}
      </View>

      <SectionHeader title={t('home.stats')} />
      <View style={st.tiles}>
        {tiles.map((x) => (
          <Card key={x.label} style={st.tile}>
            <T v="title1" color={colors.primary}>{x.value.toLocaleString('en-IN')}</T>
            <T v="footnote" color={colors.textSecondary}>{x.label}</T>
          </Card>
        ))}
      </View>

      <SectionHeader title={t('home.upcoming')} action={t('common.seeAll')} onAction={() => router.push('/events')} />
      {data.events.map((e) => (
        <Card key={e.id} onPress={() => router.push('/events')} label={e.title} style={st.eventRow}>
          <View style={st.dateBox}>
            <T v="caption" color={colors.primary}>{fmtDate(e.start_date).split(' ')[1]?.toUpperCase()}</T>
            <T v="title2" color={colors.primary}>{fmtDate(e.start_date).split(' ')[0]}</T>
          </View>
          <View style={{ flex: 1 }}>
            <T v="headline" numberOfLines={1}>{e.title}</T>
            <T v="footnote" color={colors.textSecondary}>{e.mode === 'online' ? t('events.online') : e.location}</T>
          </View>
          <ChevronRight size={20} color={colors.textTertiary} />
        </Card>
      ))}

      <SectionHeader title={t('home.topPerformers')} action={t('common.seeAll')} onAction={() => router.push('/leaderboard')} />
      <Card style={{ padding: space.xs }}>
        {data.top.map((r, i) => <LeaderboardItem key={r.student_id} r={r} board="overall" rank={i + 1} />)}
      </Card>

      {data.post && (
        <>
          <SectionHeader title={t('home.latest')} action={t('common.seeAll')} onAction={() => router.push('/feed')} />
          <FeedPost post={data.post} onLike={async () => {
            if (!user) return router.push('/login');
            const p = data.post!;
            setData({ ...data, post: { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } });
            await setLike(p, !p.liked).catch(() => {});
          }} />
        </>
      )}
      <Footer />
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, gap: space.xs },
  heroStats: { flexDirection: 'row', gap: space.xxxl, marginTop: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.35)' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  action: { flex: 1, alignItems: 'center', gap: 6, minHeight: 72 },
  actionIcon: { width: 52, height: 52, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexBasis: '46%', flexGrow: 1, gap: 2 },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  dateBox: { width: 52, height: 56, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
