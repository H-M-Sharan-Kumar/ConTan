import { Film } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EmptyState, LoadingState, StackHeader } from '@/components/basics';
import { ReelsViewer } from '@/components/ReelsViewer';
import { colors } from '@/constants/theme';
import { useLoad } from '@/lib/useLoad';
import { getPosts } from '@/services/api';
import { useLikeToggle } from '@/lib/useLikeToggle';

export default function Reels() {
  const { t } = useTranslation();
  const { data, setData } = useLoad(async () => (await getPosts()).filter((p) => p.media[0]?.type === 'video' && p.media[0].url), []);
  const toggle = useLikeToggle(data, setData);
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {!data ? <LoadingState /> : data.length === 0
        ? <View style={{ flex: 1, backgroundColor: colors.bg }}><EmptyState icon={<Film size={28} color={colors.primary} />} title={t('feed.empty')} /></View>
        : <ReelsViewer reels={data} onLike={toggle} />}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}><StackHeader title={t('feed.reels')} transparent /></View>
    </View>
  );
}
