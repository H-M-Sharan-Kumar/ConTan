import { useLocalSearchParams, useRouter } from 'expo-router';
import { BriefcaseBusiness, CircleCheck, Link as LinkIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';
import { LoadingState, ProfileAvatar, Screen, StackHeader } from '@/components/basics';
import { AchievementCard } from '@/components/cards';
import { Card, PrimaryButton, SecondaryButton, SectionHeader, T, TextField } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getAlumnus, hasRequestedMentorship, requestMentorship } from '@/services/api';

export default function AlumnusDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useSession();
  const { data: a } = useLoad(() => getAlumnus(id), [id]);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [sent, setSent] = useState(hasRequestedMentorship(id));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setErr(null);
    try {
      await requestMentorship(id, msg.trim());
      setSent(true);
      setOpen(false);
    } catch (e) {
      setErr((e as Error).message ?? t('common.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title={t('alumni.title')} />
      {!a ? <LoadingState /> : (
        <Screen>
          <Card style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xxl }}>
            <ProfileAvatar name={a.full_name} url={a.avatar_url} size={96} ring={colors.gold} />
            <T v="title1" style={{ textAlign: 'center' }}>{a.full_name}</T>
            <T v="callout" color={colors.textSecondary}>{a.branch_name} · {t('alumni.batch', { year: a.batch })}</T>
            {a.current_company && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <BriefcaseBusiness size={16} color={colors.primary} />
                <T v="headline" color={colors.primary}>{t('alumni.works', { job: a.current_job, company: a.current_company })}</T>
              </View>
            )}
            {a.bio && <T v="callout" style={{ textAlign: 'center' }}>{a.bio}</T>}
          </Card>

          {sent ? (
            <SecondaryButton label={t('profile.mentorshipSent')} disabled icon={<CircleCheck size={18} color={colors.primary} />} />
          ) : open ? (
            <Card style={{ gap: space.md }}>
              <TextField label={t('profile.mentorship')} placeholder="Introduce yourself and what you'd like help with" value={msg} onChangeText={setMsg}
                multiline maxLength={500} style={{ minHeight: 90, textAlignVertical: 'top' }} error={err} hint={`${msg.length}/500`} />
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <SecondaryButton style={{ flex: 1 }} label={t('common.cancel')} onPress={() => setOpen(false)} />
                <PrimaryButton style={{ flex: 1 }} label={t('common.send')} loading={busy} onPress={send} />
              </View>
            </Card>
          ) : (
            <PrimaryButton label={t('profile.mentorship')} onPress={() => (user ? setOpen(true) : router.push('/login'))} />
          )}
          {a.linkedin_url && <SecondaryButton label="LinkedIn" icon={<LinkIcon size={18} color={colors.primary} />} onPress={() => Linking.openURL(a.linkedin_url!)} />}

          <SectionHeader title={t('alumni.topWins')} />
          {a.top_achievements.map((x) => <AchievementCard key={x.id} a={x} showStatus={false} />)}
        </Screen>
      )}
    </View>
  );
}
