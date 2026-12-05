import { useRouter } from 'expo-router';
import { setLike } from '@/services/api';
import type { Post } from '@/services/types';
import { useSession } from './session';

// Optimistic like/unlike; guests go to Login, failures roll back.
export function useLikeToggle(posts: Post[] | null, setPosts: (p: Post[]) => void) {
  const { user } = useSession();
  const router = useRouter();
  return async (post: Post) => {
    if (!user) return router.push('/login');
    setPosts((posts ?? []).map((p) => (p.id === post.id ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } : p)));
    await setLike(post, !post.liked).catch(() => setPosts(posts ?? []));
  };
}
