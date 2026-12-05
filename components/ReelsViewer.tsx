import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View, type ListViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space } from '@/constants/theme';
import type { Post } from '@/services/types';
import { ProfileAvatar } from './basics';
import { PostActions, VideoPlayer } from './media';
import { T } from './ui';

// Full-screen vertical pager; only the visible reel plays.
export function ReelsViewer({ reels, onLike }: { reels: Post[]; onLike: (p: Post) => void }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState(0);
  const onViewable = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    if (viewableItems[0]?.index != null) setActive(viewableItems[0].index);
  }, []);

  return (
    <FlatList
      data={reels}
      keyExtractor={(p) => p.id}
      pagingEnabled
      snapToInterval={height}
      decelerationRate="fast"
      showsVerticalScrollIndicator={false}
      onViewableItemsChanged={onViewable}
      viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
      getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
      renderItem={({ item, index }) => (
        <View style={{ height, backgroundColor: '#000' }}>
          <VideoPlayer url={item.media[0]!.url!} active={index === active} fill />
          <View style={[st.info, { paddingBottom: insets.bottom + space.xxl }]} pointerEvents="box-none">
            <View style={{ flex: 1, gap: space.sm }}>
              <View style={st.author}>
                <ProfileAvatar name={item.author_name} size={36} />
                <T v="headline" color="#fff">{item.author_name}</T>
              </View>
              <T v="callout" color="#fff" numberOfLines={3}>{item.body}</T>
            </View>
            <PostActions post={item} onLike={() => onLike(item)} dark />
          </View>
        </View>
      )}
    />
  );
}

const st = StyleSheet.create({
  info: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: space.lg, gap: space.md, backgroundColor: 'rgba(0,0,0,0.25)', paddingTop: space.lg },
  author: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
