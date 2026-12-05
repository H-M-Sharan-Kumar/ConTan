import { ShieldCheck, UserMinus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { confirm } from '@/components/admin';
import { LoadingState, ProfileAvatar, Screen, StackHeader } from '@/components/basics';
import { Card, Chip, IconButton, PrimaryButton, SectionHeader, T, TextField } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useRequireAdmin } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { createAdmin, getAdmins, removeAdmin } from '@/services/admin';

export default function ManageAdmins() {
  const user = useRequireAdmin(true);
  const { data, setData, reload } = useLoad(() => (user ? getAdmins() : Promise.resolve([])), [user]);
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function add() {
    const e = {
      name: f.name.trim().length >= 2 ? undefined : 'Enter the full name.',
      email: /^[^\s@]+@bitm\.edu\.in$/i.test(f.email.trim()) ? undefined : 'Use a @bitm.edu.in email.',
      password: f.password.length >= 8 ? undefined : 'Temporary password must be at least 8 characters.',
    };
    setErrors(e);
    setNote(null);
    if (Object.values(e).some(Boolean)) return;
    setBusy(true);
    try {
      await createAdmin(f.name.trim(), f.email.trim().toLowerCase(), f.password);
      setNote(`${f.name.trim()} can now log in. Share the temporary password privately and ask them to change it.`);
      setF({ name: '', email: '', password: '' });
      reload();
    } catch (err) {
      setErrors({ form: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  if (!user || !data) return <View style={{ flex: 1 }}><StackHeader title="Manage admins" /><LoadingState /></View>;
  return (
    <View style={{ flex: 1 }}>
      <StackHeader title="Manage admins" />
      <Screen>
        <Card style={{ paddingVertical: space.xs }}>
          {data.map((a, i) => (
            <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md,
              borderTopWidth: i ? 0.5 : 0, borderTopColor: colors.separator }}>
              <ProfileAvatar name={a.full_name} size={40} />
              <View style={{ flex: 1 }}>
                <T v="headline">{a.full_name}</T>
                <T v="footnote" color={colors.textTertiary}>{a.college_email}</T>
              </View>
              {a.role === 'super_admin'
                ? <Chip tone="primary" label="HOD" icon={<ShieldCheck size={12} color={colors.primary} />} />
                : (
                  <IconButton label={`Remove ${a.full_name}`} onPress={async () => {
                    if (!(await confirm(`Remove ${a.full_name}?`, 'Their account is deleted and they lose admin access. This can’t be undone.', 'Remove'))) return;
                    try { await removeAdmin(a.id); setData(data.filter((x) => x.id !== a.id)); } catch (e) { setErrors({ form: (e as Error).message }); }
                  }}>
                    <UserMinus size={20} color={colors.danger} />
                  </IconButton>
                )}
            </View>
          ))}
        </Card>

        <SectionHeader title="Add an admin" />
        <Card style={{ gap: space.lg }}>
          <TextField label="Full name" placeholder="Prof. Name" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} error={errors.name} />
          <TextField label="College email" placeholder="name@bitm.edu.in" value={f.email} onChangeText={(v) => setF({ ...f, email: v })} error={errors.email}
            autoCapitalize="none" keyboardType="email-address" />
          <TextField label="Temporary password" value={f.password} onChangeText={(v) => setF({ ...f, password: v })} error={errors.password}
            secureTextEntry autoComplete="new-password" hint="They should change it after first login." />
          {errors.form && <T v="footnote" color={colors.danger}>{errors.form}</T>}
          {note && <T v="footnote" color={colors.success}>{note}</T>}
          <PrimaryButton label="Create admin account" loading={busy} onPress={add} />
        </Card>
      </Screen>
    </View>
  );
}
