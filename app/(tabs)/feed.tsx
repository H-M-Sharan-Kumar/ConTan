import { useRouter } from 'expo-router';
import { ChevronRight, Film, Newspaper } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EmptyState, LoadingState, Screen } from '@/components/basics';
import { FeedPost } from '@/components/media';
import { Card, T } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getPosts, setLike } from '@/services/api';
import type { Post } from '@/services/types';

export function useLikeToggle(posts: Post[] | null, setPosts: (p: Post[]) => void) {
  const { user } = useSession();
  const router = useRouter();
  return async (post: Post) => {
    if (!user) return router.push('/login');
    setPosts((posts ?? []).map((p) => (p.id === post.id ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } : p)));
    await setLike(post, !post.liked).catch(() => setPosts(posts ?? []));
  };
}

export default function Feed() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data, setData, refreshing, reload } = useLoad(getPosts, []);
  const toggle = useLikeToggle(data, setData);
  const reels = (data ?? []).filter((p) => p.media.some((m) => m.type === 'video')).length;

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Card onPress={() => router.push('/feed/reels')} label={t('feed.reels')} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Film size={22} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <T v="headline">{t('feed.reels')}</T>
          <T v="footnote" color={colors.textSecondary}>{reels} short videos of BITM wins</T>
        </View>
        <ChevronRight size={20} color={colors.textTertiary} />
      </Card>
      {!data ? <LoadingState /> : data.length === 0
        ? <EmptyState icon={<Newspaper size={28} color={colors.primary} />} title={t('feed.empty')} body={t('feed.emptyBody')} />
        : data.map((p) => <FeedPost key={p.id} post={p} onLike={() => toggle(p)} />)}
    </Screen>
  );
}
