import { useRouter } from 'expo-router';
import { CircleCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AuthShell } from '@/components/AuthShell';
import { Card, PlainButton, PrimaryButton, T, TextField } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { COLLEGE_EMAIL } from '@/lib/format';
import { useSession } from '@/lib/session';
import { parseCollegeEmail } from '@/services/api';

type Parsed = Awaited<ReturnType<typeof parseCollegeEmail>>;

export default function Signup() {
  const { t } = useTranslation();
  const router = useRouter();
  const { signUp } = useSession();
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [parsed, setParsed] = useState<Parsed>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  // Live preview of USN / branch / year as soon as the email looks right.
  useEffect(() => {
    if (!COLLEGE_EMAIL.test(f.email.trim())) return setParsed(null);
    let live = true;
    parseCollegeEmail(f.email).then((p) => live && setParsed(p));
    return () => { live = false; };
  }, [f.email]);

  async function submit() {
    const e = {
      name: f.name.trim().length >= 2 ? undefined : t('auth.errName'),
      email: COLLEGE_EMAIL.test(f.email.trim()) && parsed ? undefined : t('auth.errEmail'),
      password: f.password.length >= 8 ? undefined : t('auth.errPassword'),
      confirm: f.confirm === f.password ? undefined : t('auth.errMatch'),
    };
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setBusy(true);
    const err = await signUp(f.email, f.password, f.name);
    setBusy(false);
    if (err) return setErrors({ form: err.startsWith('auth.') ? t(err) : err });
    setDone(true);
  }

  if (done) {
    return (
      <AuthShell title={t('auth.signupTitle')} subtitle={t('auth.checkInbox')}>
        <PrimaryButton label={t('common.login')} onPress={() => router.replace('/login')} />
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('auth.signupTitle')} subtitle={t('auth.signupSubtitle')}>
      <View style={{ gap: space.lg }}>
        <TextField label={t('auth.fullName')} placeholder={t('auth.fullNameHint')} value={f.name} onChangeText={set('name')} error={errors.name} autoComplete="name" textContentType="name" />
        <TextField label={t('auth.email')} placeholder={t('auth.emailHint')} value={f.email} onChangeText={set('email')} error={errors.email}
          keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        {parsed && (
          <Card style={{ backgroundColor: colors.primarySoft, shadowOpacity: 0, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <CircleCheck size={18} color={colors.primary} />
              <T v="subhead" color={colors.primary}>{t('auth.detected')}</T>
            </View>
            <T v="headline">{t('auth.usn')}: {parsed.usn}</T>
            <T v="callout" color={colors.textSecondary}>{t('auth.branch')}: {parsed.branch_name}</T>
            <T v="callout" color={colors.textSecondary}>{t('auth.year', { year: parsed.current_year, grad: parsed.graduation_year })}</T>
          </Card>
        )}
        <TextField label={t('auth.password')} placeholder={t('auth.passwordHint')} value={f.password} onChangeText={set('password')} error={errors.password}
          secureTextEntry autoComplete="new-password" textContentType="newPassword" />
        <TextField label={t('auth.confirmPassword')} value={f.confirm} onChangeText={set('confirm')} error={errors.confirm} secureTextEntry autoComplete="new-password" />
        {errors.form && <T v="footnote" color={colors.danger}>{errors.form}</T>}
        <PrimaryButton label={t('auth.createAccount')} loading={busy} onPress={submit} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
        <T v="callout" color={colors.textSecondary}>{t('auth.haveAccount')}</T>
        <PlainButton compact label={t('common.login')} onPress={() => router.replace('/login')} />
      </View>
    </AuthShell>
  );
}
