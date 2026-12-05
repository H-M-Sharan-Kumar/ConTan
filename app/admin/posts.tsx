import * as ImagePicker from 'expo-image-picker';
import { Film, Image as ImageIcon, Pin, PinOff, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { confirm } from '@/components/admin';
import { FilterTabs, LoadingState, MediaPlaceholder, Screen, SearchBar, StackHeader } from '@/components/basics';
import { Card, Chip, IconButton, PrimaryButton, SecondaryButton, T, TextField } from '@/components/ui';
import { colors, MIN_TOUCH, radius, space } from '@/constants/theme';
import { timeAgo } from '@/lib/format';
import { useRequireAdmin } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { createPost, deletePost, searchStudents, setPinned, type NewMedia } from '@/services/admin';
import { getPosts } from '@/services/api';
import type { Profile } from '@/services/types';

const IMAGE_MAX = 5 * 1024 * 1024;
const VIDEO_MAX = 50 * 1024 * 1024;

export default function AdminPosts() {
  const user = useRequireAdmin();
  const [tab, setTab] = useState<'new' | 'manage'>('new');
  return (
    <View style={{ flex: 1 }}>
      <StackHeader title="Feed posts" />
      <View style={{ padding: space.lg, paddingBottom: 0 }}>
        <FilterTabs value={tab} onChange={setTab} options={[{ key: 'new', label: 'New post' }, { key: 'manage', label: 'Published' }]} />
      </View>
      {!user ? <LoadingState /> : tab === 'new' ? <Composer authorName={user.full_name} onDone={() => setTab('manage')} /> : <Manage />}
    </View>
  );
}

function Composer({ authorName, onDone }: { authorName: string; onDone: () => void }) {
  const [body, setBody] = useState('');
  const [media, setMedia] = useState<NewMedia[]>([]);
  const [pinned, setPin] = useState(false);
  const [q, setQ] = useState('');
  const [tags, setTags] = useState<Profile[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { data: results } = useLoad(() => (q.trim().length >= 2 ? searchStudents(q) : Promise.resolve([])), [q]);

  async function pick() {
    setErr(null);
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, selectionLimit: 4, videoMaxDuration: 60, quality: 0.8 });
    if (r.canceled) return;
    const picked: NewMedia[] = r.assets.map((a) => ({
      uri: a.uri, type: a.type === 'video' ? 'video' : 'image', mimeType: a.mimeType, file: a.file,
      duration: a.duration ? a.duration / 1000 : undefined, name: a.fileName ?? `media-${Date.now()}.${a.type === 'video' ? 'mp4' : 'jpg'}`,
    }));
    const all = [...media, ...picked];
    const videos = all.filter((m) => m.type === 'video');
    if (videos.length > 0 && all.length > 1) return setErr('A post can have up to 4 images, or exactly 1 video.');
    if (all.length > 4) return setErr('A post can have up to 4 images.');
    if (videos.some((v) => (v.duration ?? 0) > 60)) return setErr('Videos must be 60 seconds or shorter.');
    const tooBig = r.assets.find((a, i) => (a.fileSize ?? 0) > (picked[i]!.type === 'video' ? VIDEO_MAX : IMAGE_MAX));
    if (tooBig) return setErr('Images must be under 5 MB and videos under 50 MB.');
    setMedia(all);
  }

  async function publish() {
    if (!body.trim() && media.length === 0) return setErr('Write something or attach media.');
    setBusy(true);
    setErr(null);
    try {
      await createPost(body.trim(), media, tags.map((s) => s.id), pinned, authorName);
      setBody(''); setMedia([]); setTags([]); setPin(false);
      onDone();
    } catch (e) {
      setErr((e as Error).message ?? 'Could not publish.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Card style={{ gap: space.lg }}>
        <TextField label="Post" placeholder="Share a win with the campus…" value={body} onChangeText={setBody} multiline maxLength={5000}
          style={{ minHeight: 110, textAlignVertical: 'top' }} hint={`${body.length}/5000`} />
        {media.length > 0 && (
          <View style={st.grid}>
            {media.map((m, i) => (
              <View key={m.uri} style={{ flexBasis: '47%', flexGrow: 1 }}>
                <MediaPlaceholder height={110} caption={m.name}
                  icon={m.type === 'video' ? <Film size={26} color={colors.primary} /> : <ImageIcon size={26} color={colors.primary} />} />
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${m.name}`} style={st.remove}
                  onPress={() => setMedia(media.filter((_, k) => k !== i))}>
                  <X size={16} color="#fff" />
                </Pressable>
              </View>
            ))}
          </View>
        )}
        <SecondaryButton label="Add photos or a video" icon={<ImageIcon size={18} color={colors.primary} />} onPress={pick} />
        <T v="footnote" color={colors.textTertiary}>Up to 4 images (5 MB each) or 1 video up to 60 s and 50 MB.</T>
      </Card>

      <Card style={{ gap: space.md }}>
        <T v="headline">Tag students</T>
        <T v="footnote" color={colors.textSecondary}>Tagged students get a “You were featured” notification.</T>
        <SearchBar value={q} onChangeText={setQ} placeholder="Search by name or USN" />
        {(results ?? []).filter((s) => !tags.some((x) => x.id === s.id)).slice(0, 5).map((s) => (
          <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Tag ${s.full_name}`} onPress={() => { setTags([...tags, s]); setQ(''); }} style={st.result}>
            <T v="body" style={{ flex: 1 }}>{s.full_name}</T>
            <T v="footnote" color={colors.textTertiary}>{s.usn}</T>
          </Pressable>
        ))}
        {tags.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {tags.map((s) => (
              <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Remove tag ${s.full_name}`} onPress={() => setTags(tags.filter((x) => x.id !== s.id))}>
                <Chip tone="primary" label={s.full_name} icon={<X size={12} color={colors.primary} />} />
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      <Card style={st.toggle}>
        <View style={{ flex: 1 }}>
          <T v="body">Pin to top of feed</T>
          <T v="footnote" color={colors.textTertiary}>Pinned posts stay above newer ones.</T>
        </View>
        <Switch value={pinned} onValueChange={setPin} accessibilityLabel="Pin to top of feed" trackColor={{ true: colors.primary, false: colors.border }} />
      </Card>
      {err && <T v="footnote" color={colors.danger} accessibilityLiveRegion="polite">{err}</T>}
      <PrimaryButton label="Publish post" loading={busy} onPress={publish} />
    </Screen>
  );
}

function Manage() {
  const { data, setData, refreshing, reload } = useLoad(getPosts, []);
  if (!data) return <LoadingState />;
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      {data.map((p) => (
        <Card key={p.id} style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <T v="subhead">{p.author_name}</T>
              <T v="caption" color={colors.textTertiary}>{timeAgo(p.created_at)} · {p.likes} likes · {p.media.length ? `${p.media.length} ${p.media[0]!.type}${p.media.length > 1 ? 's' : ''}` : 'text only'}</T>
            </View>
            {p.is_pinned && <Chip tone="primary" label="Pinned" />}
            <IconButton label={p.is_pinned ? 'Unpin post' : 'Pin post'} onPress={async () => {
              await setPinned(p, !p.is_pinned);
              setData(data.map((x) => (x.id === p.id ? { ...x, is_pinned: !p.is_pinned } : x)));
            }}>
              {p.is_pinned ? <PinOff size={20} color={colors.primary} /> : <Pin size={20} color={colors.primary} />}
            </IconButton>
            <IconButton label="Delete post" onPress={async () => {
              if (!(await confirm('Delete this post?', 'It disappears from the feed and reels. This can’t be undone.', 'Delete'))) return;
              await deletePost(p);
              setData(data.filter((x) => x.id !== p.id));
            }}>
              <Trash2 size={20} color={colors.danger} />
            </IconButton>
          </View>
          <T v="callout" numberOfLines={3}>{p.body}</T>
        </Card>
      ))}
    </Screen>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  remove: { position: 'absolute', top: 6, right: 6, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH, paddingHorizontal: space.sm, borderRadius: radius.sm, backgroundColor: colors.bg },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
