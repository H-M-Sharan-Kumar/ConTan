import { CalendarCheck, Radar } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { ReviewActions } from '@/components/admin';
import { EmptyState, FilterTabs, LoadingState, Screen, StackHeader } from '@/components/basics';
import { EventCard } from '@/components/cards';
import { Card, Chip, PrimaryButton, SecondaryButton, T, TextField } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { ISO_DATE } from '@/lib/format';
import { useRequireAdmin } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { addEvent, getEventQueue, reviewEvent, scanNow } from '@/services/admin';

export default function AdminEvents() {
  const user = useRequireAdmin();
  const [tab, setTab] = useState<'review' | 'add'>('review');
  return (
    <View style={{ flex: 1 }}>
      <StackHeader title="Events" />
      <View style={{ padding: space.lg, paddingBottom: 0 }}>
        <FilterTabs value={tab} onChange={setTab} options={[{ key: 'review', label: 'Review queue' }, { key: 'add', label: 'Add manually' }]} />
      </View>
      {!user ? <LoadingState /> : tab === 'review' ? <Queue /> : <AddForm onDone={() => setTab('review')} />}
    </View>
  );
}

function Queue() {
  const { data, setData, refreshing, reload } = useLoad(getEventQueue, []);
  const [scan, setScan] = useState<{ busy: boolean; msg?: string; err?: boolean }>({ busy: false });

  async function runScan() {
    setScan({ busy: true });
    try {
      const r = await scanNow();
      setScan({ busy: false, msg: `Found ${r.found} events, ${r.inserted} new waiting for review.` });
      reload();
    } catch (e) {
      setScan({ busy: false, err: true, msg: (e as Error).message });
    }
  }

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Card style={{ gap: space.sm }}>
        <T v="headline">Event Discovery Agent</T>
        <T v="footnote" color={colors.textSecondary}>Searches the web for hackathons and sports events every 6 hours. New finds wait here for approval. A scan takes about 30 seconds.</T>
        <SecondaryButton label="Scan now" loading={scan.busy} icon={<Radar size={18} color={colors.primary} />} onPress={runScan} />
        {scan.msg && <T v="footnote" color={scan.err ? colors.danger : colors.success} accessibilityLiveRegion="polite">{scan.msg}</T>}
      </Card>
      {!data ? <LoadingState /> : data.length === 0 ? (
        <EmptyState icon={<CalendarCheck size={28} color={colors.primary} />} title="Nothing to review" body="Approved events appear in the Events tab for everyone." />
      ) : data.map((e) => (
        <View key={e.id} style={{ gap: space.sm }}>
          <Chip tone="warning" label="Waiting for review" />
          <EventCard e={{ ...e, is_past: true }} />
          <ReviewActions
            onApprove={async () => { await reviewEvent(e, 'approved'); setData(data.filter((x) => x.id !== e.id)); }}
            onReject={async () => { await reviewEvent(e, 'rejected'); setData(data.filter((x) => x.id !== e.id)); }} />
        </View>
      ))}
    </Screen>
  );
}

const EMPTY = { title: '', url: '', location: '', state: 'Karnataka', start_date: '', end_date: '', registration_deadline: '', description: '' };

function AddForm({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState(EMPTY);
  const [type, setType] = useState<'hackathon' | 'sports'>('hackathon');
  const [mode, setMode] = useState<'offline' | 'online'>('offline');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof EMPTY) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const date = (v: string) => (!v || (ISO_DATE.test(v) && !Number.isNaN(Date.parse(v))) ? undefined : 'Use YYYY-MM-DD.');

  async function save() {
    const e = {
      title: f.title.trim() ? undefined : 'Enter the event title.',
      url: /^https?:\/\/\S+$/i.test(f.url.trim()) ? undefined : 'Enter the registration link (https://…).',
      start_date: date(f.start_date), end_date: date(f.end_date) ?? (f.end_date && f.start_date && f.end_date < f.start_date ? 'Ends before it starts.' : undefined),
      registration_deadline: date(f.registration_deadline),
      location: mode === 'offline' && !f.location.trim() ? 'Enter the city.' : undefined,
    };
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setBusy(true);
    try {
      const n = (v: string) => v.trim() || null;
      await addEvent({ title: f.title.trim(), type, mode, url: f.url.trim(), location: mode === 'online' ? null : n(f.location), state: mode === 'online' ? null : n(f.state),
        start_date: n(f.start_date), end_date: n(f.end_date), registration_deadline: n(f.registration_deadline), description: n(f.description) });
      setF(EMPTY);
      onDone();
    } catch (err) {
      const m = (err as { code?: string; message?: string });
      setErrors({ form: m.code === '23505' ? 'This event already exists (same title and start date).' : m.message ?? 'Could not save.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Card style={{ gap: space.lg }}>
        <TextField label="Title" value={f.title} onChangeText={set('title')} error={errors.title} maxLength={300} />
        <FilterTabs value={type} onChange={setType} options={[{ key: 'hackathon', label: 'Hackathon' }, { key: 'sports', label: 'Sports' }]} />
        <FilterTabs value={mode} onChange={setMode} options={[{ key: 'offline', label: 'In person' }, { key: 'online', label: 'Online' }]} />
        <TextField label="Registration link" placeholder="https://" value={f.url} onChangeText={set('url')} error={errors.url} autoCapitalize="none" keyboardType="url" />
        {mode === 'offline' && (
          <>
            <TextField label="City" value={f.location} onChangeText={set('location')} error={errors.location} />
            <TextField label="State" value={f.state} onChangeText={set('state')} />
          </>
        )}
        <TextField label="Starts" placeholder="YYYY-MM-DD" value={f.start_date} onChangeText={set('start_date')} error={errors.start_date} maxLength={10} />
        <TextField label="Ends (optional)" placeholder="YYYY-MM-DD" value={f.end_date} onChangeText={set('end_date')} error={errors.end_date} maxLength={10} />
        <TextField label="Apply by" placeholder="YYYY-MM-DD" value={f.registration_deadline} onChangeText={set('registration_deadline')} error={errors.registration_deadline} maxLength={10} />
        <TextField label="Description" value={f.description} onChangeText={set('description')} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
      </Card>
      {errors.form && <T v="footnote" color={colors.danger}>{errors.form}</T>}
      <PrimaryButton label="Publish event" loading={busy} onPress={save} />
      <T v="footnote" color={colors.textTertiary} style={{ textAlign: 'center' }}>Events you add are approved right away.</T>
    </Screen>
  );
}
