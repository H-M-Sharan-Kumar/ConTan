import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Composer } from '@/components/Composer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState, LoadingState, ProfileAvatar, Screen, StackHeader } from '@/components/basics';
import { FeedPost } from '@/components/media';
import { Card, SectionHeader, T } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { timeAgo } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { addComment, getPost, setLike } from '@/services/api';
import { MessageCircle } from 'lucide-react-native';

export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const { data: post, setData } = useLoad(() => getPost(id), [id]);
  const [text, setText] = useState('');

  async function like() {
    if (!user) return router.push('/login');
    if (!post) return;
    setData({ ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) });
    await setLike(post, !post.liked).catch(() => setData(post));
  }
  async function send() {
    if (!user) return router.push('/login');
    const body = text.trim();
    if (!body || !post) return;
    setText('');
    const c = await addComment(post.id, user.full_name, body);
    setData({ ...post, comments: [...post.comments.filter((x) => x.id !== c.id), c] });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StackHeader title={t('feed.title')} />
      {!post ? <LoadingState /> : (
        <>
          <Screen>
            <FeedPost post={post} onLike={like} detail />
            <SectionHeader title={`${t('feed.comments')} (${post.comments.length})`} />
            {post.comments.length === 0
              ? <EmptyState icon={<MessageCircle size={28} color={colors.primary} />} title={t('feed.noComments')} />
              : post.comments.map((c) => (
                <Card key={c.id} style={st.comment}>
                  <ProfileAvatar name={c.author} size={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="subhead">{c.author} <T v="caption" color={colors.textTertiary}>· {timeAgo(c.created_at)}</T></T>
                    <T v="callout">{c.body}</T>
                  </View>
                </Card>
              ))}
          </Screen>
          <Composer value={text} onChange={setText} onSend={send} placeholder={t('feed.addComment')} bottom={insets.bottom} />
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  comment: { flexDirection: 'row', gap: space.md, paddingVertical: space.md },
});
