import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, CircleCheck, MessageCircle, Users } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EmptyState, LoadingState, Screen, StackHeader } from '@/components/basics';
import { TeamMemberList } from '@/components/cards';
import { Card, Chip, PrimaryButton, SecondaryButton, SectionHeader, T, TextField } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { fmtDate } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getTeam, requestJoin } from '@/services/api';

export default function TeamDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useSession();
  const { data, setData } = useLoad(async () => ({ team: await getTeam(id) }), [id]);
  const team = data?.team;
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!data) return <View style={{ flex: 1 }}><StackHeader title={t('teams.title')} /><LoadingState /></View>;
  if (!team) return <View style={{ flex: 1 }}><StackHeader title={t('teams.title')} /><EmptyState icon={<Users size={28} color={colors.primary} />} title="Team not found" /></View>;

  const member = team.members.some((m) => m.user_id === user?.id);
  async function join() {
    setBusy(true);
    setErr(null);
    try {
      await requestJoin(team!, msg.trim());
      setData({ team: { ...team!, requested: true } });
      setOpen(false);
    } catch (e) {
      setErr((e as Error).message ?? t('common.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title={team.title} />
      <Screen>
        <Card style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            <Chip tone={team.status === 'open' ? 'success' : 'neutral'} label={team.status === 'open' ? t('teams.statusOpen') : t('teams.full')} />
            {team.event_type && <Chip tone="primary" label={t(`events.${team.event_type === 'hackathon' ? 'hackathons' : 'sports'}`)} />}
          </View>
          <T v="title1">{team.title}</T>
          <T v="callout" color={colors.textSecondary}>{t('teams.event')}: {team.event_title}</T>
          {team.apply_by && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <CalendarDays size={14} color={colors.textSecondary} />
              <T v="footnote" color={colors.textSecondary}>{t('teams.applyBy', { date: fmtDate(team.apply_by) })}</T>
            </View>
          )}
          {team.description && <T v="body">{team.description}</T>}
        </Card>

        <SectionHeader title={t('teams.skills')} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{team.skills_needed.map((s) => <Chip key={s} tone="primary" label={s} />)}</View>

        <SectionHeader title={`${t('teams.members')} · ${team.members.length}/${team.max_members}`} />
        <TeamMemberList members={team.members} max={team.max_members} />

        <View style={{ marginTop: space.lg, gap: space.sm }}>
          {member ? (
            <PrimaryButton label={t('teams.chat')} icon={<MessageCircle size={18} color="#fff" />} onPress={() => router.push(`/teams/${team.id}/chat`)} />
          ) : team.requested ? (
            <SecondaryButton label={t('teams.requested')} disabled icon={<CircleCheck size={18} color={colors.primary} />} />
          ) : team.status !== 'open' ? (
            <SecondaryButton label={t('teams.full')} disabled />
          ) : open ? (
            <Card style={{ gap: space.md }}>
              <TextField label={t('teams.message')} placeholder="Say what you bring to the team" value={msg} onChangeText={setMsg}
                multiline maxLength={500} style={{ minHeight: 80, textAlignVertical: 'top' }} error={err} />
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <SecondaryButton style={{ flex: 1 }} label={t('common.cancel')} onPress={() => setOpen(false)} />
                <PrimaryButton style={{ flex: 1 }} label={t('common.send')} loading={busy} onPress={join} />
              </View>
            </Card>
          ) : (
            <PrimaryButton label={t('teams.join')} onPress={() => (user ? setOpen(true) : router.push('/login'))} />
          )}
        </View>
      </Screen>
    </View>
  );
}
