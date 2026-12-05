import { useRouter } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View, type TextInputInstance } from 'react-native';
import { AuthShell } from '@/components/AuthShell';
import { PlainButton, PrimaryButton, SecondaryButton, T, TextField } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { COLLEGE_EMAIL } from '@/lib/format';
import { useSession } from '@/lib/session';

export default function Login() {
  const { t } = useTranslation();
  const router = useRouter();
  const { signIn, startDemo } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const pwRef = useRef<TextInputInstance>(null);

  async function submit() {
    // Staff (HOD/admin) emails aren't USNs, so only check the domain here.
    const e = {
      email: /@bitm\.edu\.in$/i.test(email.trim()) ? undefined : t('auth.errEmail'),
      password: password.length >= 8 ? undefined : t('auth.errPassword'),
    };
    setErrors(e);
    if (e.email || e.password) return;
    setBusy(true);
    const { error: err, admin } = await signIn(email, password);
    setBusy(false);
    if (err) return setErrors({ form: err.startsWith('auth.') ? t(err) : err });
    router.replace(admin ? '/admin' : '/');
  }

  return (
    <AuthShell title={t('auth.welcomeBack')} subtitle={t('auth.loginSubtitle')}>
      <View style={{ gap: space.lg }}>
        <TextField label={t('auth.email')} placeholder={t('auth.emailHint')} value={email} onChangeText={setEmail}
          error={errors.email} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="username"
          returnKeyType="next" onSubmitEditing={() => pwRef.current?.focus()}
          onBlur={() => email && setErrors((x) => ({ ...x, email: /@bitm\.edu\.in$/i.test(email.trim()) ? undefined : t('auth.errEmail') }))} />
        <TextField ref={pwRef} label={t('auth.password')} placeholder={t('auth.passwordHint')} value={password} onChangeText={setPassword}
          error={errors.password} secureTextEntry={!show} autoComplete="current-password" textContentType="password"
          returnKeyType="go" onSubmitEditing={submit}
          right={
            <Pressable accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'} onPress={() => setShow(!show)} hitSlop={12}>
              {show ? <EyeOff size={20} color={colors.textTertiary} /> : <Eye size={20} color={colors.textTertiary} />}
            </Pressable>
          } />
        {errors.form && <T v="footnote" color={colors.danger} accessibilityLiveRegion="polite">{errors.form}</T>}
        <PrimaryButton label={t('common.login')} loading={busy} onPress={submit} />
        <SecondaryButton label={t('auth.demo')} onPress={() => { startDemo(); router.replace('/'); }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
        <T v="callout" color={colors.textSecondary}>{t('auth.noAccount')}</T>
        <PlainButton compact label={t('auth.createAccount')} onPress={() => router.push('/signup')} />
      </View>
      <PlainButton compact label="Explore the admin dashboard (demo HOD)" onPress={() => { startDemo(true); router.replace('/admin'); }} />
      <PlainButton compact label="Browse without an account" onPress={() => router.replace('/')} />
    </AuthShell>
  );
}
