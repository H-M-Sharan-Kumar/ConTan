import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { CircleCheck, FileText, Paperclip, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { EmptyState, FilterTabs, LoadingState, Screen, StackHeader } from '@/components/basics';
import { Card, PrimaryButton, SecondaryButton, T, TextField } from '@/components/ui';
import { colors, MIN_TOUCH, radius, space } from '@/constants/theme';
import { ISO_DATE } from '@/lib/format';
import { useRequireUser } from '@/lib/session';
import { submitAchievement, type PickedFile } from '@/services/api';
import type { Level, Pillar, Result } from '@/services/types';

const RESULTS: Record<Exclude<Pillar, 'academic'>, Result[]> = {
  hackathon: ['first', 'second', 'third', 'participation'],
  sports: ['gold', 'silver', 'bronze', 'participation'],
};
const MAX_BYTES = 5 * 1024 * 1024;

export default function Submit() {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useRequireUser();
  const [pillar, setPillar] = useState<Pillar>('hackathon');
  const [name, setName] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [level, setLevel] = useState<Level | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [cgpa, setCgpa] = useState('');
  const [link, setLink] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (!user) return <LoadingState />;

  async function pick() {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true });
    if (r.canceled) return;
    const a = r.assets[0]!;
    if ((a.size ?? 0) > MAX_BYTES) return setErrors((e) => ({ ...e, proof: 'File is larger than 5 MB.' }));
    setErrors((e) => ({ ...e, proof: undefined }));
    setFile({ uri: a.uri, name: a.name, mimeType: a.mimeType, file: a.file });
  }

  async function submit() {
    const isAcad = pillar === 'academic';
    const g = Number(cgpa);
    const e = {
      name: name.trim() ? undefined : t('submit.errName'),
      date: ISO_DATE.test(date) && !Number.isNaN(Date.parse(date)) ? undefined : t('submit.errDate'),
      cgpa: !isAcad || (cgpa !== '' && g >= 0 && g <= 10) ? undefined : t('submit.errCgpa'),
      choice: isAcad || (level && result) ? undefined : t('submit.errChoice'),
      proof: file ? undefined : t('submit.errProof'),
      link: !link || /^https?:\/\//i.test(link) ? undefined : 'Links must start with https://',
    };
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setBusy(true);
    try {
      await submitAchievement({
        pillar, event_name: name.trim(), event_date: date, event_link: link.trim() || null,
        level: isAcad ? null : level, result: isAcad ? null : result, cgpa: isAcad ? g : null,
      }, file!);
      setDone(true);
    } catch (err) {
      setErrors({ form: (err as Error).message ?? t('common.error') });
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <View style={{ flex: 1 }}>
        <StackHeader title={t('submit.title')} />
        <EmptyState icon={<CircleCheck size={28} color={colors.success} />} title={t('common.pending')} body={t('submit.submitted')}
          action={t('profile.mySubmissions')} onAction={() => router.replace('/me')} />
      </View>
    );
  }

  const choose = <K extends string>(opts: K[], value: K | null, onChange: (k: K) => void, label: string) => (
    <View style={{ gap: space.xs }}>
      <T v="subhead" color={colors.textSecondary}>{label}</T>
      <FilterTabs scroll value={value as K} onChange={onChange} options={opts.map((k) => ({ key: k, label: t(`submit.${k as string}`) }))} />
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StackHeader title={t('submit.title')} />
      <Screen>
        <T v="subhead" color={colors.textSecondary}>{t('submit.pillar')}</T>
        <FilterTabs value={pillar} onChange={(p) => { setPillar(p); setResult(null); }}
          options={(['hackathon', 'sports', 'academic'] as const).map((k) => ({ key: k, label: t(`leaderboard.${k}`) }))} />
        <Card style={{ gap: space.lg }}>
          <TextField label={t('submit.eventName')} placeholder={pillar === 'academic' ? 'e.g. Semester 5 CGPA' : t('submit.eventNameHint')}
            value={name} onChangeText={setName} error={errors.name} maxLength={200} />
          <TextField label={t('submit.date')} hint={t('submit.dateHint')} value={date} onChangeText={setDate} error={errors.date}
            keyboardType="numbers-and-punctuation" maxLength={10} />
          {pillar === 'academic' ? (
            <TextField label={t('submit.cgpa')} placeholder={t('submit.cgpaHint')} value={cgpa} onChangeText={setCgpa} error={errors.cgpa} keyboardType="decimal-pad" maxLength={5} />
          ) : (
            <>
              {choose<Level>(['college', 'state', 'national'], level, setLevel, t('submit.level'))}
              {choose<Result>(RESULTS[pillar], result, setResult, t('submit.result'))}
              {errors.choice && <T v="footnote" color={colors.danger}>{errors.choice}</T>}
            </>
          )}
          <View style={{ gap: space.xs }}>
            <T v="subhead" color={colors.textSecondary}>{t('submit.proof')}</T>
            {file ? (
              <View style={st.file}>
                <FileText size={22} color={colors.primary} />
                <T v="callout" numberOfLines={1} style={{ flex: 1 }}>{file.name}</T>
                <Pressable accessibilityRole="button" accessibilityLabel="Remove file" onPress={() => setFile(null)} style={st.remove}>
                  <X size={18} color={colors.textSecondary} />
                </Pressable>
              </View>
            ) : (
              <SecondaryButton label={t('submit.attach')} icon={<Paperclip size={18} color={colors.primary} />} onPress={pick} />
            )}
            <T v="footnote" color={errors.proof ? colors.danger : colors.textTertiary}>{errors.proof ?? t('submit.proofHint')}</T>
          </View>
          <TextField label={t('submit.link')} placeholder="https://" value={link} onChangeText={setLink} error={errors.link} autoCapitalize="none" keyboardType="url" />
        </Card>
        {errors.form && <T v="footnote" color={colors.danger}>{errors.form}</T>}
        <PrimaryButton label={t('submit.submit')} loading={busy} onPress={submit} />
        <T v="footnote" color={colors.textTertiary} style={{ textAlign: 'center' }}>Points are added after an admin verifies your certificate.</T>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  file: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  remove: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
});
