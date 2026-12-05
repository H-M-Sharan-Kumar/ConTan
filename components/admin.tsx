// Small building blocks shared by the admin screens.
import { Check, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import { PrimaryButton, SecondaryButton, T, TextField } from './ui';

export const ACTION_LABEL: Record<string, string> = {
  verified_achievement: 'verified an achievement', rejected_achievement: 'rejected an achievement', created_post: 'published a post',
  approved_event: 'approved an event', rejected_event: 'rejected an event', alumni_override: 'changed an alumni status',
  created_admin: 'added an admin', removed_admin: 'removed an admin', changed_role: 'changed a role',
};

// Destructive confirmation that works on web too (Alert.alert has no buttons there).
export function confirm(title: string, message: string, destructiveLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
    { text: destructiveLabel, style: 'destructive', onPress: () => resolve(true) },
  ]));
}

// Approve / reject pair; reject asks for a reason when `needsReason`.
export function ReviewActions({ onApprove, onReject, needsReason, approveLabel = 'Approve' }: {
  onApprove: () => Promise<void>; onReject: (reason: string) => Promise<void>; needsReason?: boolean; approveLabel?: string;
}) {
  const [mode, setMode] = useState<'idle' | 'reason'>('idle');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const go = async (kind: 'approve' | 'reject') => {
    if (kind === 'reject' && needsReason && mode === 'idle') return setMode('reason');
    if (kind === 'reject' && needsReason && !reason.trim()) return setErr('Tell the student why, so they can fix it.');
    setBusy(kind);
    setErr(null);
    try {
      await (kind === 'approve' ? onApprove() : onReject(reason.trim()));
    } catch (e) {
      setErr((e as Error).message ?? 'Something went wrong.');
      setBusy(null);
    }
  };

  return (
    <View style={{ gap: space.sm }}>
      {mode === 'reason' && (
        <TextField label="Reason for rejection" placeholder="e.g. Certificate is blurry, please re-upload" value={reason} onChangeText={setReason} maxLength={300} />
      )}
      {err && <T v="footnote" color={colors.danger}>{err}</T>}
      <View style={st.row}>
        <SecondaryButton compact style={st.flex} label={mode === 'reason' ? 'Confirm reject' : 'Reject'}
          loading={busy === 'reject'} disabled={!!busy} icon={<X size={16} color={colors.primary} />} onPress={() => go('reject')} />
        {mode === 'reason'
          ? <SecondaryButton compact style={st.flex} label="Cancel" onPress={() => { setMode('idle'); setErr(null); }} />
          : <PrimaryButton compact style={st.flex} label={approveLabel} loading={busy === 'approve'} disabled={!!busy} icon={<Check size={16} color="#fff" />} onPress={() => go('approve')} />}
      </View>
    </View>
  );
}

const st = StyleSheet.create({ row: { flexDirection: 'row', gap: space.sm }, flex: { flex: 1 } });
