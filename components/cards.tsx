import { useRouter } from 'expo-router';
import { Award, Bell, CalendarDays, CircleCheck, CircleX, Code, Crown, GraduationCap, Hourglass, MapPin, Medal, Monitor, UserPlus, Users } from 'lucide-react-native';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { fmtDate, timeAgo } from '@/lib/format';
import type { Achievement, AppNotification, Board, CampusEvent, LeaderRow, Pillar, Profile, Team, TeamMember } from '@/services/types';
import { ProfileAvatar } from './basics';
import { Card, Chip, PrimaryButton, SecondaryButton, T } from './ui';

export const PILLAR_ICON = { academic: GraduationCap, hackathon: Code, sports: Medal } as const;

export function AchievementCard({ a, showStatus = true }: { a: Pick<Achievement, 'pillar' | 'event_name' | 'event_date' | 'level' | 'result' | 'cgpa' | 'points'> & { status?: Achievement['status'] }; showStatus?: boolean }) {
  const { t } = useTranslation();
  const Icon = PILLAR_ICON[a.pillar];
  const detail = a.pillar === 'academic'
    ? t('leaderboard.cgpa', { value: a.cgpa })
    : [a.result && t(`submit.${a.result}`), a.level && t(`submit.${a.level}`)].filter(Boolean).join(' · ');
  const status = a.status && showStatus ? {
    verified: <Chip tone="success" label={t('common.verified')} icon={<CircleCheck size={12} color={colors.success} />} />,
    pending: <Chip tone="warning" label={t('common.pending')} icon={<Hourglass size={12} color={colors.warning} />} />,
    rejected: <Chip tone="danger" label={t('common.rejected')} icon={<CircleX size={12} color={colors.danger} />} />,
  }[a.status] : null;
  return (
    <Card style={st.row}>
      <View style={st.iconBox}><Icon size={22} color={colors.primary} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="headline" numberOfLines={2}>{a.event_name}</T>
        <T v="footnote" color={colors.textSecondary}>{[detail, fmtDate(a.event_date)].filter(Boolean).join(' · ')}</T>
        {status && <View style={{ marginTop: space.xs }}>{status}</View>}
      </View>
      {a.points != null && <T v="headline" color={colors.primary}>+{a.points}</T>}
    </Card>
  );
}

export function EventCard({ e, onToggle, busy }: { e: CampusEvent; onToggle?: () => void; busy?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const Icon = e.type === 'hackathon' ? Code : Medal;
  return (
    <Card style={{ gap: space.md }}>
      <View style={st.row}>
        <View style={st.iconBox}><Icon size={22} color={colors.primary} /></View>
        <View style={{ flex: 1, gap: 4 }}>
          <T v="headline">{e.title}</T>
          <View style={st.meta}>
            {e.mode === 'online' ? <Monitor size={14} color={colors.textSecondary} /> : <MapPin size={14} color={colors.textSecondary} />}
            <T v="footnote" color={colors.textSecondary}>{e.mode === 'online' ? t('events.online') : [e.location, e.state].filter(Boolean).join(', ')}</T>
          </View>
          <View style={st.meta}>
            <CalendarDays size={14} color={colors.textSecondary} />
            <T v="footnote" color={colors.textSecondary}>{[fmtDate(e.start_date), e.end_date && fmtDate(e.end_date)].filter(Boolean).join(' – ')}</T>
          </View>
        </View>
      </View>
      {e.description && <T v="callout" color={colors.textSecondary}>{e.description}</T>}
      <View style={[st.meta, { justifyContent: 'space-between' }]}>
        {e.registration_deadline && !e.is_past
          ? <Chip tone="warning" label={t('events.deadline', { date: fmtDate(e.registration_deadline) })} />
          : <View />}
        <T v="footnote" color={colors.textTertiary}>{t('events.interested', { count: e.interested_count })}</T>
      </View>
      {!e.is_past && (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {e.interested
            ? <SecondaryButton compact style={{ flex: 1 }} label={t('events.registered')} loading={busy} onPress={onToggle} icon={<CircleCheck size={16} color={colors.primary} />} />
            : <PrimaryButton compact style={{ flex: 1 }} label={t('events.register')} loading={busy} onPress={onToggle} />}
          <SecondaryButton compact style={{ flex: 1 }} label={t('events.findTeam')} onPress={() => router.push('/teams')} />
        </View>
      )}
    </Card>
  );
}

export const scoreText = (r: LeaderRow, board: Board, t: TFunction) =>
  board === 'academic' ? t('leaderboard.cgpa', { value: r.academic_cgpa?.toFixed(2) })
    : board === 'hackathon' ? t('common.points', { count: r.hackathon_points })
      : board === 'sports' ? t('common.points', { count: r.sports_points })
        : t('leaderboard.score', { value: Math.round(r.overall_score) });

export function LeaderboardItem({ r, board, rank, highlight }: { r: LeaderRow; board: Board; rank: number; highlight?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${t('leaderboard.rank', { rank })}, ${r.full_name}, ${scoreText(r, board, t)}`}
      onPress={() => router.push(`/profile/${r.student_id}`)}
      style={({ pressed }) => [st.lbRow, highlight && { backgroundColor: colors.primarySoft }, pressed && { opacity: 0.7 }]}>
      <T v="headline" color={colors.textSecondary} style={{ width: 28, textAlign: 'center' }}>{rank}</T>
      <ProfileAvatar name={r.full_name} url={r.avatar_url} size={40} />
      <View style={{ flex: 1 }}>
        <T v="headline" numberOfLines={1}>{r.full_name}</T>
        <T v="footnote" color={colors.textTertiary}>{r.usn} · {r.branch_code}</T>
      </View>
      <T v="subhead" color={colors.primary}>{scoreText(r, board, t)}</T>
    </Pressable>
  );
}

const MEDAL = [colors.gold, colors.silver, colors.bronze];
export function Podium({ rows, board }: { rows: LeaderRow[]; board: Board }) {
  const { t } = useTranslation();
  const router = useRouter();
  const order = [rows[1], rows[0], rows[2]];
  return (
    <View style={st.podium}>
      {order.map((r, i) => {
        if (!r) return <View key={i} style={{ flex: 1 }} />;
        const place = i === 1 ? 1 : i === 0 ? 2 : 3;
        return (
          <Pressable key={r.student_id} style={st.podiumCol} accessibilityRole="button"
            accessibilityLabel={`${t('leaderboard.rank', { rank: place })}, ${r.full_name}, ${scoreText(r, board, t)}`}
            onPress={() => router.push(`/profile/${r.student_id}`)}>
            {place === 1 && <Crown size={22} color={colors.gold} fill={colors.gold} />}
            <ProfileAvatar name={r.full_name} url={r.avatar_url} size={place === 1 ? 72 : 56} ring={MEDAL[place - 1]} />
            <T v="subhead" numberOfLines={1} style={{ textAlign: 'center' }}>{r.full_name.split(' ')[0]}</T>
            <T v="caption" color={colors.primary}>{scoreText(r, board, t)}</T>
            <View style={[st.step, { height: place === 1 ? 64 : place === 2 ? 46 : 34, backgroundColor: MEDAL[place - 1] }]}>
              <T v="headline" color="#fff">{place}</T>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const NOTE_ICON: Record<string, typeof Bell> = {
  achievement_verified: CircleCheck, achievement_rejected: CircleX, featured: Award, join_request: UserPlus, join_accepted: Users,
  join_rejected: Users, team_removed: Users, mentorship_request: GraduationCap, mentorship_accepted: GraduationCap, mentorship_rejected: GraduationCap, events_found: CalendarDays,
};
export function NotificationItem({ n, onPress }: { n: AppNotification; onPress: () => void }) {
  const Icon = NOTE_ICON[n.type] ?? Bell;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${n.is_read ? '' : 'Unread. '}${n.title}. ${n.body ?? ''}`} onPress={onPress}
      style={({ pressed }) => [st.note, !n.is_read && { backgroundColor: colors.primarySoft }, pressed && { opacity: 0.7 }]}>
      <View style={[st.iconBox, { backgroundColor: n.is_read ? colors.bg : colors.surface }]}><Icon size={20} color={colors.primary} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="headline">{n.title}</T>
        {n.body && <T v="callout" color={colors.textSecondary}>{n.body}</T>}
        <T v="caption" color={colors.textTertiary}>{timeAgo(n.created_at)}</T>
      </View>
      {!n.is_read && <View style={st.dot} />}
    </Pressable>
  );
}

export function StudentProfileHeader({ p, stats }: { p: Profile; stats: { label: string; value: string }[] }) {
  const { t } = useTranslation();
  return (
    <Card style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xxl }}>
      <ProfileAvatar name={p.full_name} url={p.avatar_url} size={88} ring={colors.primary} />
      <T v="title1" style={{ textAlign: 'center' }}>{p.full_name}</T>
      <T v="callout" color={colors.textSecondary}>{[p.usn, p.branch_code, p.graduation_year && `${p.is_alumni ? t('profile.alumni') : t('profile.student')} · ${p.graduation_year}`].filter(Boolean).join(' · ')}</T>
      {p.bio && <T v="callout" color={colors.text} style={{ textAlign: 'center' }}>{p.bio}</T>}
      <View style={st.stats}>
        {stats.map((s) => (
          <View key={s.label} style={{ flex: 1, alignItems: 'center' }}>
            <T v="title2" color={colors.primary}>{s.value}</T>
            <T v="caption" color={colors.textTertiary}>{s.label}</T>
          </View>
        ))}
      </View>
    </Card>
  );
}

export function TeamMemberList({ members, max }: { members: TeamMember[]; max: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Card style={{ paddingVertical: space.sm }}>
      {members.map((m, i) => (
        <Pressable key={m.user_id} accessibilityRole="button" accessibilityLabel={m.full_name} onPress={() => router.push(`/profile/${m.user_id}`)}
          style={[st.member, i > 0 && st.divider]}>
          <ProfileAvatar name={m.full_name} url={m.avatar_url} size={40} />
          <View style={{ flex: 1 }}>
            <T v="headline">{m.full_name}</T>
            <T v="footnote" color={colors.textTertiary} numberOfLines={1}>{m.skills.join(' · ')}</T>
          </View>
          {m.is_owner && <Chip tone="primary" label={t('teams.owner')} />}
        </Pressable>
      ))}
      {Array.from({ length: Math.max(0, max - members.length) }).map((_, i) => (
        <View key={i} style={[st.member, st.divider]}>
          <View style={st.openSlot}><UserPlus size={18} color={colors.textTertiary} /></View>
          <T v="callout" color={colors.textTertiary}>Open spot</T>
        </View>
      ))}
    </Card>
  );
}

export function TeamCard({ team }: { team: Team }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Card onPress={() => router.push(`/teams/${team.id}`)} label={team.title} style={{ gap: space.sm }}>
      <View style={[st.meta, { justifyContent: 'space-between' }]}>
        <Chip tone={team.status === 'open' ? 'success' : 'neutral'} label={team.status === 'open' ? t('teams.statusOpen') : t('teams.full')} />
        <T v="footnote" color={colors.textTertiary}>{t('common.members', { count: team.members.length, max: team.max_members })}</T>
      </View>
      <T v="title2">{team.title}</T>
      <T v="footnote" color={colors.textSecondary}>{team.event_title}</T>
      {team.description && <T v="callout" color={colors.textSecondary} numberOfLines={2}>{team.description}</T>}
      <View style={[st.meta, { flexWrap: 'wrap' }]}>{team.skills_needed.map((s) => <Chip key={s} tone="primary" label={s} />)}</View>
      <View style={st.meta}>
        {team.members.slice(0, 4).map((m, i) => (
          <View key={m.user_id} style={{ marginLeft: i ? -10 : 0, borderRadius: 18, borderWidth: 2, borderColor: colors.surface }}>
            <ProfileAvatar name={m.full_name} url={m.avatar_url} size={32} />
          </View>
        ))}
      </View>
    </Card>
  );
}

export const pillarLabel = (p: Pillar, t: TFunction) => t(`leaderboard.${p}`);

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  iconBox: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lbRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: colors.surface, minHeight: 64 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, paddingTop: space.lg },
  podiumCol: { flex: 1, alignItems: 'center', gap: 4 },
  step: { alignSelf: 'stretch', borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginTop: space.xs },
  note: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'flex-start' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, marginTop: 6 },
  stats: { flexDirection: 'row', alignSelf: 'stretch', marginTop: space.md, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  member: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: 56 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  openSlot: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
