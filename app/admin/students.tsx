import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, FileText, Paperclip, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { EmptyState, FilterTabs, LoadingState, ProfileAvatar, Screen, SearchBar, StackHeader } from '@/components/basics';
import { Card, Chip, PlainButton, PrimaryButton, SecondaryButton, T, TextField } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { ISO_DATE } from '@/lib/format';
import { useRequireAdmin } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { addVerifiedRecord, searchStudents, setAlumni } from '@/services/admin';
import type { PickedFile } from '@/services/api';
import type { Level, Pillar, Profile, Result } from '@/services/types';

export default function AdminStudents() {
  const user = useRequireAdmin();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const { data, setData } = useLoad(() => (user ? searchStudents(q) : Promise.resolve([])), [user, q]);

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title="Students" />
      <Screen>
        <SearchBar value={q} onChangeText={setQ} placeholder="Search by name or USN" />
        {!data ? <LoadingState /> : data.length === 0 ? (
          <EmptyState icon={<Users size={28} color={colors.primary} />} title="No students found" body="Try a different name or USN." />
        ) : data.map((s) => (
          <StudentRow key={s.id} s={s} open={open === s.id} onToggle={() => setOpen(open === s.id ? null : s.id)}
            onChange={(p) => setData(data.map((x) => (x.id === p.id ? p : x)))} />
        ))}
      </Screen>
    </View>
  );
}

function StudentRow({ s, open, onToggle, onChange }: { s: Profile; open: boolean; onToggle: () => void; onChange: (p: Profile) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Card style={{ gap: space.md }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${s.full_name}, ${s.usn}`} onPress={onToggle} style={st.head}>
        <ProfileAvatar name={s.full_name} url={s.avatar_url} size={40} />
        <View style={{ flex: 1 }}>
          <T v="headline">{s.full_name}</T>
          <T v="footnote" color={colors.textTertiary}>{s.usn} · {s.branch_code} · Batch of {s.graduation_year}</T>
        </View>
        {s.is_alumni && <Chip tone="primary" label="Alumni" />}
        {open ? <ChevronUp size={20} color={colors.textTertiary} /> : <ChevronDown size={20} color={colors.textTertiary} />}
      </Pressable>
      {open && (
        <View style={{ gap: space.md }}>
          <View style={st.toggle}>
            <View style={{ flex: 1 }}>
              <T v="body">Alumni</T>
              <T v="footnote" color={colors.textTertiary}>Overrides the automatic 1 August move. Locks the status.</T>
            </View>
            <Switch value={s.is_alumni} disabled={busy} accessibilityLabel="Alumni status" trackColor={{ true: colors.primary, false: colors.border }}
              onValueChange={async (v) => {
                setBusy(true); setErr(null);
                try { await setAlumni(s, v); onChange({ ...s, is_alumni: v }); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
              }} />
          </View>
          {err && <T v="footnote" color={colors.danger}>{err}</T>}
          <AddRecord studentId={s.id} />
          <PlainButton compact label="View public profile" onPress={() => router.push(`/profile/${s.id}`)} />
        </View>
      )}
    </Card>
  );
}

const RESULTS: Record<Exclude<Pillar, 'academic'>, Result[]> = { hackathon: ['first', 'second', 'third', 'participation'], sports: ['gold', 'silver', 'bronze', 'participation'] };
const LABEL: Record<string, string> = { first: '1st', second: '2nd', third: '3rd', participation: 'Participated', gold: 'Gold', silver: 'Silver', bronze: 'Bronze', college: 'College', state: 'State', national: 'National' };

// Adds a record that is verified immediately (still needs the certificate on file).
function AddRecord({ studentId }: { studentId: string }) {
  const [show, setShow] = useState(false);
  const [pillar, setPillar] = useState<Pillar>('hackathon');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [level, setLevel] = useState<Level>('college');
  const [result, setResult] = useState<Result>('participation');
  const [cgpa, setCgpa] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!show) return <SecondaryButton compact label="Add a verified record" onPress={() => setShow(true)} />;

  async function save() {
    const g = Number(cgpa);
    const problem = !name.trim() ? 'Enter the event name.' : !ISO_DATE.test(date) ? 'Date must be YYYY-MM-DD.'
      : pillar === 'academic' && !(cgpa !== '' && g >= 0 && g <= 10) ? 'CGPA must be between 0 and 10.' : !file ? 'Attach the certificate.' : null;
    if (problem) return setMsg({ text: problem, ok: false });
    setBusy(true);
    try {
      const acad = pillar === 'academic';
      await addVerifiedRecord(studentId, { pillar, event_name: name.trim(), event_date: date, level: acad ? null : level, result: acad ? null : result, cgpa: acad ? g : null }, file!);
      setMsg({ text: 'Record added and verified.', ok: true });
      setName(''); setDate(''); setCgpa(''); setFile(null);
    } catch (e) {
      setMsg({ text: (e as Error).message ?? 'Could not save.', ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={st.form}>
      <T v="headline">Add a verified record</T>
      <FilterTabs value={pillar} onChange={(p) => { setPillar(p); setResult('participation'); }}
        options={[{ key: 'hackathon', label: 'Hackathon' }, { key: 'sports', label: 'Sports' }, { key: 'academic', label: 'Academic' }]} />
      <TextField label="Event or exam" value={name} onChangeText={setName} maxLength={200} />
      <TextField label="Date" placeholder="YYYY-MM-DD" value={date} onChangeText={setDate} maxLength={10} />
      {pillar === 'academic' ? <TextField label="CGPA" value={cgpa} onChangeText={setCgpa} keyboardType="decimal-pad" maxLength={5} /> : (
        <>
          <FilterTabs scroll value={level} onChange={setLevel} options={(['college', 'state', 'national'] as const).map((k) => ({ key: k, label: LABEL[k]! }))} />
          <FilterTabs scroll value={result} onChange={setResult} options={RESULTS[pillar].map((k) => ({ key: k, label: LABEL[k]! }))} />
        </>
      )}
      {file ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <FileText size={18} color={colors.primary} />
          <T v="callout" numberOfLines={1} style={{ flex: 1 }}>{file.name}</T>
          <PlainButton compact label="Remove" onPress={() => setFile(null)} />
        </View>
      ) : (
        <SecondaryButton compact label="Attach certificate" icon={<Paperclip size={16} color={colors.primary} />} onPress={async () => {
          const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] });
          if (r.canceled) return;
          const a = r.assets[0]!;
          if ((a.size ?? 0) > 5 * 1024 * 1024) return setMsg({ text: 'File is larger than 5 MB.', ok: false });
          setFile({ uri: a.uri, name: a.name, mimeType: a.mimeType, file: a.file });
        }} />
      )}
      {msg && <T v="footnote" color={msg.ok ? colors.success : colors.danger}>{msg.text}</T>}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <SecondaryButton compact style={{ flex: 1 }} label="Close" onPress={() => { setShow(false); setMsg(null); }} />
        <PrimaryButton compact style={{ flex: 1 }} label="Save record" loading={busy} onPress={save} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  form: { gap: space.md, padding: space.md, borderRadius: 12, backgroundColor: colors.bg },
});
