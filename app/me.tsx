import { useRouter } from 'expo-router';
import { Award, Bell, ChevronRight, LayoutDashboard, LogOut, Pencil, Trophy, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { EmptyState, FilterTabs, Footer, LoadingState, Screen, StackHeader } from '@/components/basics';
import { AchievementCard, StudentProfileHeader } from '@/components/cards';
import { Card, Chip, IconButton, PrimaryButton, SecondaryButton, SectionHeader, T, TextField } from '@/components/ui';
import { colors, MIN_TOUCH, space } from '@/constants/theme';
import { LANGUAGES, setLanguage } from '@/lib/i18n';
import { useRequireUser, useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getAchievements, getRank, updateMyProfile } from '@/services/api';

export default function MyProfile() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const user = useRequireUser();
  const { signOut, reloadUser, demo, isAdmin } = useSession();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ full_name: '', bio: '', skills: '', github_url: '', linkedin_url: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { data } = useLoad(async () => {
    if (!user) return null;
    const [subs, rank] = await Promise.all([getAchievements(user.id), getRank(user.id)]);
    return { subs, rank };
  }, [user]);

  if (!user || !data) return <View style={{ flex: 1 }}><StackHeader title={t('profile.me')} /><LoadingState /></View>;

  const startEdit = () => {
    setForm({ full_name: user.full_name, bio: user.bio ?? '', skills: user.skills.join(', '), github_url: user.github_url ?? '', linkedin_url: user.linkedin_url ?? '' });
    setErr(null);
    setEditing(true);
  };
  async function save() {
    if (form.full_name.trim().length < 2) return setErr(t('auth.errName'));
    const urls = [form.github_url, form.linkedin_url].filter(Boolean);
    if (urls.some((u) => !/^https?:\/\//i.test(u))) return setErr('Links must start with https://');
    setBusy(true);
    try {
      await updateMyProfile({
        full_name: form.full_name.trim(), bio: form.bio.trim() || null,
        skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20),
        github_url: form.github_url.trim() || null, linkedin_url: form.linkedin_url.trim() || null,
      });
      await reloadUser();
      setEditing(false);
    } catch (e) {
      setErr((e as Error).message ?? t('common.error'));
    } finally {
      setBusy(false);
    }
  }
  const verified = data.subs.filter((a) => a.status === 'verified').length;
  const rows = [
    ...(isAdmin ? [{ label: 'Admin dashboard', Icon: LayoutDashboard, href: '/admin' }] as const : []),
    { label: t('submit.title'), Icon: Upload, href: '/submit' },
    { label: t('notifications.title'), Icon: Bell, href: '/notifications' },
    { label: t('alumni.title'), Icon: Award, href: '/alumni' },
    { label: t('leaderboard.title'), Icon: Trophy, href: '/leaderboard' },
  ] as const;

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title={t('profile.me')} right={!editing && (
        <IconButton label={t('profile.edit')} onPress={startEdit}><Pencil size={20} color={colors.primary} /></IconButton>
      )} />
      <Screen>
        {demo && <Chip tone="warning" label="Demo account · changes stay on this device" />}
        {editing ? (
          <Card style={{ gap: space.lg }}>
            <TextField label={t('auth.fullName')} value={form.full_name} onChangeText={(v) => setForm({ ...form, full_name: v })} />
            <TextField label={t('profile.bio')} value={form.bio} onChangeText={(v) => setForm({ ...form, bio: v })} multiline maxLength={1000} style={{ minHeight: 80, textAlignVertical: 'top' }} />
            <TextField label={t('profile.skills')} hint="Separate with commas" value={form.skills} onChangeText={(v) => setForm({ ...form, skills: v })} autoCapitalize="none" />
            <TextField label="GitHub" placeholder="https://github.com/you" value={form.github_url} onChangeText={(v) => setForm({ ...form, github_url: v })} autoCapitalize="none" keyboardType="url" />
            <TextField label="LinkedIn" placeholder="https://linkedin.com/in/you" value={form.linkedin_url} onChangeText={(v) => setForm({ ...form, linkedin_url: v })} autoCapitalize="none" keyboardType="url" />
            <T v="footnote" color={colors.textTertiary}>USN, branch and year come from your college email and can’t be changed.</T>
            {err && <T v="footnote" color={colors.danger}>{err}</T>}
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <SecondaryButton style={{ flex: 1 }} label={t('common.cancel')} onPress={() => setEditing(false)} />
              <PrimaryButton style={{ flex: 1 }} label={t('common.save')} loading={busy} onPress={save} />
            </View>
          </Card>
        ) : (
          <StudentProfileHeader p={user} stats={[
            { label: t('profile.rankOverall'), value: data.rank?.overall_rank ? `#${data.rank.overall_rank}` : '—' },
            { label: t('profile.score'), value: data.rank ? String(Math.round(data.rank.overall_score)) : '—' },
            { label: t('profile.wins'), value: String(verified) },
          ]} />
        )}
        {!editing && user.skills.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{user.skills.map((s) => <Chip key={s} tone="primary" label={s} />)}</View>
        )}

        <Card style={{ paddingVertical: space.xs }}>
          {rows.map(({ label, Icon, href }, i) => (
            <Pressable key={href} accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(href)} style={[st.row, i > 0 && st.divider]}>
              <Icon size={20} color={colors.primary} />
              <T v="body" style={{ flex: 1 }}>{label}</T>
              <ChevronRight size={18} color={colors.textTertiary} />
            </Pressable>
          ))}
        </Card>

        <SectionHeader title={t('profile.mySubmissions')} action={t('home.submit')} onAction={() => router.push('/submit')} />
        {data.subs.length === 0
          ? <EmptyState icon={<Trophy size={28} color={colors.primary} />} title={t('profile.noAchievements')} body={t('profile.noAchievementsBody')} />
          : data.subs.map((a) => <AchievementCard key={a.id} a={a} />)}

        <SectionHeader title={t('common.language')} />
        <FilterTabs value={i18n.language} onChange={setLanguage} options={LANGUAGES.map((l) => ({ key: l.code as string, label: l.label }))} />

        <SecondaryButton style={{ marginTop: space.xxl }} label={t('common.logout')}
          icon={<LogOut size={18} color={colors.primary} />}
          onPress={async () => { await signOut(); router.replace('/'); }} />
        <Footer />
      </Screen>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH + 8 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
});
