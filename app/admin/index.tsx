import { useRouter } from 'expo-router';
import { CalendarCheck, ChevronRight, ClipboardCheck, Newspaper, ShieldCheck, UserCog, Users } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { ACTION_LABEL } from '@/components/admin';
import { Footer, LoadingState, ProfileAvatar, Screen, StackHeader } from '@/components/basics';
import { Card, Chip, SecondaryButton, SectionHeader, T } from '@/components/ui';
import { colors, MIN_TOUCH, radius, space } from '@/constants/theme';
import { timeAgo } from '@/lib/format';
import { useRequireAdmin, useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getOverview } from '@/services/admin';

export default function AdminOverview() {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useRequireAdmin();
  const { signOut, demo } = useSession();
  const { data, refreshing, reload } = useLoad(() => (user ? getOverview() : Promise.resolve(null)), [user]);

  if (!user || !data) return <View style={{ flex: 1 }}><StackHeader title="Admin" /><LoadingState /></View>;
  const isHod = user.role === 'super_admin';
  const tiles = [
    { label: 'Pending verifications', value: data.pending, tone: data.pending ? colors.warning : colors.primary },
    { label: 'Events to review', value: data.pendingEvents, tone: data.pendingEvents ? colors.warning : colors.primary },
    { label: 'Active students', value: data.students, tone: colors.primary },
    { label: 'Verified wins', value: data.verified, tone: colors.primary },
  ];
  const rows = [
    { label: 'Verification queue', Icon: ClipboardCheck, href: '/admin/verify', badge: data.pending },
    { label: 'Feed posts', Icon: Newspaper, href: '/admin/posts', badge: 0 },
    { label: 'Events', Icon: CalendarCheck, href: '/admin/events', badge: data.pendingEvents },
    { label: 'Students', Icon: Users, href: '/admin/students', badge: 0 },
    ...(isHod ? [{ label: 'Manage admins', Icon: UserCog, href: '/admin/admins', badge: 0 }] : []),
  ] as const;

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title="Admin dashboard" />
      <Screen refreshing={refreshing} onRefresh={reload}>
        {demo && <Chip tone="warning" label="Demo admin · changes stay on this device" />}
        <Card style={st.me}>
          <ProfileAvatar name={user.full_name} url={user.avatar_url} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="headline">{user.full_name}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <ShieldCheck size={14} color={colors.primary} />
              <T v="footnote" color={colors.primary}>{isHod ? 'HOD · Super admin' : 'Admin'}</T>
            </View>
          </View>
        </Card>

        <View style={st.tiles}>
          {tiles.map((x) => (
            <Card key={x.label} style={st.tile}>
              <T v="title1" color={x.tone}>{x.value}</T>
              <T v="footnote" color={colors.textSecondary}>{x.label}</T>
            </Card>
          ))}
        </View>

        <Card style={{ paddingVertical: space.xs }}>
          {rows.map(({ label, Icon, href, badge }, i) => (
            <Pressable key={href} accessibilityRole="button" accessibilityLabel={badge ? `${label}, ${badge} waiting` : label}
              onPress={() => router.push(href)} style={({ pressed }) => [st.row, i > 0 && st.divider, pressed && { opacity: 0.6 }]}>
              <View style={st.rowIcon}><Icon size={20} color={colors.primary} /></View>
              <T v="body" style={{ flex: 1 }}>{label}</T>
              {badge > 0 && <View style={st.badge}><T v="caption" color="#fff">{badge}</T></View>}
              <ChevronRight size={18} color={colors.textTertiary} />
            </Pressable>
          ))}
        </Card>

        <SectionHeader title="Recent activity" />
        <Card style={{ paddingVertical: space.xs }}>
          {data.activity.length === 0 && <T v="callout" color={colors.textTertiary} style={{ paddingVertical: space.md }}>No admin activity yet.</T>}
          {data.activity.slice(0, 10).map((a, i) => (
            <View key={a.id} style={[st.activity, i > 0 && st.divider]}>
              <T v="callout" style={{ flex: 1 }}><T v="callout" style={{ fontWeight: '600' }}>{a.admin_name}</T> {ACTION_LABEL[a.action] ?? a.action.replace(/_/g, ' ')}</T>
              <T v="caption" color={colors.textTertiary}>{timeAgo(a.created_at)}</T>
            </View>
          ))}
        </Card>

        <SecondaryButton style={{ marginTop: space.lg }} label="Open the student app" onPress={() => router.replace('/')} />
        <SecondaryButton label={t('common.logout')} onPress={async () => { await signOut(); router.replace('/login'); }} />
        <Footer />
      </Screen>
    </View>
  );
}

const st = StyleSheet.create({
  me: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexBasis: '46%', flexGrow: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH + 8 },
  rowIcon: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  badge: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, backgroundColor: colors.warning, alignItems: 'center', justifyContent: 'center' },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  activity: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
