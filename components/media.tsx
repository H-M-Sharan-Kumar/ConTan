import { useEvent } from 'expo';
import { useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Heart, MessageCircle, Pause, Pin, Play, Share2, Volume2, VolumeX } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, MIN_TOUCH, radius, space } from '@/constants/theme';
import { timeAgo } from '@/lib/format';
import type { Post } from '@/services/types';
import { MediaPlaceholder, ProfileAvatar } from './basics';
import { Card, Chip, T } from './ui';

export function VideoPlayer({ url, active = true, fill, style }: { url: string; active?: boolean; fill?: boolean; style?: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(url, (p) => { p.loop = true; p.muted = true; });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);

  return (
    <View style={[fill ? StyleSheet.absoluteFill : st.frame, style]}>
      <VideoView player={player} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} contentFit={fill ? 'cover' : 'contain'} nativeControls={false} />
      <Pressable accessibilityRole="button" accessibilityLabel={isPlaying ? 'Pause video' : 'Play video'} style={StyleSheet.absoluteFill}
        onPress={() => (isPlaying ? player.pause() : player.play())}>
        {!isPlaying && <View style={st.center}><View style={st.bigPlay}><Play size={30} color="#fff" fill="#fff" /></View></View>}
      </Pressable>
      <View style={[st.controls, fill && { bottom: undefined, top: 100, left: undefined, right: space.lg }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={isPlaying ? 'Pause video' : 'Play video'} style={st.ctrl}
          onPress={() => (isPlaying ? player.pause() : player.play())}>
          {isPlaying ? <Pause size={18} color="#fff" fill="#fff" /> : <Play size={18} color="#fff" fill="#fff" />}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={muted ? 'Unmute' : 'Mute'} style={st.ctrl}
          onPress={() => { player.muted = !muted; setMuted(!muted); }}>
          {muted ? <VolumeX size={18} color="#fff" /> : <Volume2 size={18} color="#fff" />}
        </Pressable>
      </View>
    </View>
  );
}

export function PostActions({ post, onLike, dark }: { post: Post; onLike: () => void; dark?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const fg = dark ? '#fff' : colors.textSecondary;
  const items = [
    { key: 'like', label: `${post.liked ? 'Unlike' : t('common.like')}, ${post.likes}`, onPress: onLike, count: post.likes,
      icon: <Heart size={22} color={post.liked ? colors.danger : fg} fill={post.liked ? colors.danger : 'transparent'} /> },
    { key: 'comment', label: `${t('common.comment')}, ${post.comments.length}`, onPress: () => router.push(`/feed/${post.id}`), count: post.comments.length,
      icon: <MessageCircle size={22} color={fg} /> },
    { key: 'share', label: t('common.share'), onPress: () => Share.share({ message: post.body }).catch(() => {}), count: null, icon: <Share2 size={22} color={fg} /> },
  ];
  return (
    <View style={[st.actions, dark && st.actionsDark]}>
      {items.map((a) => (
        <Pressable key={a.key} accessibilityRole="button" accessibilityLabel={a.label} onPress={a.onPress} style={[st.action, dark && { flexDirection: 'column' }]}>
          {a.icon}
          {a.count != null && <T v="subhead" color={fg}>{a.count}</T>}
        </Pressable>
      ))}
    </View>
  );
}

export function FeedPost({ post, onLike, detail }: { post: Post; onLike: () => void; detail?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const video = post.media.find((m) => m.type === 'video');
  const images = post.media.filter((m) => m.type === 'image');
  return (
    <Card style={{ paddingHorizontal: 0, gap: space.md }}>
      <View style={[st.head, { paddingHorizontal: space.lg }]}>
        <ProfileAvatar name={post.author_name} size={40} />
        <View style={{ flex: 1 }}>
          <T v="headline" numberOfLines={1}>{post.author_name}</T>
          <T v="caption" color={colors.textTertiary}>{timeAgo(post.created_at)}</T>
        </View>
        {post.is_pinned && <Chip tone="primary" label="Pinned" icon={<Pin size={12} color={colors.primary} />} />}
      </View>
      <Pressable disabled={detail} accessibilityRole="button" onPress={() => router.push(`/feed/${post.id}`)} style={{ paddingHorizontal: space.lg }}>
        <T v="body">{post.body}</T>
      </Pressable>
      {video?.url ? (
        <View style={{ marginHorizontal: space.lg }}><VideoPlayer url={video.url} active={!!detail} /></View>
      ) : images.length > 0 && (
        <View style={[st.grid, { paddingHorizontal: space.lg }]}>
          {images.map((m) => (
            <View key={m.path} style={{ flexBasis: images.length > 1 ? '48%' : '100%', flexGrow: 1 }}>
              <MediaPlaceholder caption={m.caption} height={images.length > 1 ? 140 : 190} />
            </View>
          ))}
        </View>
      )}
      {post.tags.length > 0 && (
        <View style={[st.tags, { paddingHorizontal: space.lg }]}>
          <T v="footnote" color={colors.textSecondary}>{t('feed.featured')}:</T>
          {post.tags.map((s) => (
            <Pressable key={s.id} accessibilityRole="link" onPress={() => router.push(`/profile/${s.id}`)} hitSlop={8}>
              <T v="footnote" color={colors.primary} style={{ fontWeight: '600' }}>{s.full_name}</T>
            </Pressable>
          ))}
        </View>
      )}
      <View style={{ paddingHorizontal: space.sm }}><PostActions post={post} onLike={onLike} /></View>
    </Card>
  );
}

const st = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: radius.md, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bigPlay: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', paddingLeft: 4 },
  controls: { position: 'absolute', left: space.sm, bottom: space.sm, flexDirection: 'row', gap: space.sm },
  ctrl: { width: MIN_TOUCH - 4, height: MIN_TOUCH - 4, borderRadius: radius.pill, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  actions: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator, paddingTop: space.xs },
  actionsDark: { flexDirection: 'column', borderTopWidth: 0, gap: space.lg },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: space.md, justifyContent: 'center' },
});
