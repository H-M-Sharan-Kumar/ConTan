import { useRouter } from 'expo-router';
import { Trophy, Upload, Users } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlainButton, PrimaryButton, T } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useSession } from '@/lib/session';

const SLIDES = [
  { key: 's1', Icon: Upload },
  { key: 's2', Icon: Trophy },
  { key: 's3', Icon: Users },
] as const;

export default function Onboarding() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { finishOnboarding } = useSession();
  const [i, setI] = useState(0);
  const list = useRef<FlatList>(null);
  const last = i === SLIDES.length - 1;

  const finish = () => { finishOnboarding(); router.replace('/login'); };
  const next = () => (last ? finish() : list.current?.scrollToIndex({ index: i + 1 }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, paddingTop: insets.top, paddingBottom: insets.bottom + space.lg }}>
      <View style={{ alignItems: 'flex-end', paddingHorizontal: space.sm }}>
        <PlainButton compact label={t('onboarding.skip')} onPress={finish} />
      </View>
      <FlatList
        ref={list}
        style={{ flex: 1 }}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.key}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        onScroll={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        scrollEventThrottle={64}
        renderItem={({ item: { key, Icon } }) => (
          <View style={[st.slide, { width }]}>
            <View style={st.art}><Icon size={72} color={colors.primary} strokeWidth={1.5} /></View>
            <T v="largeTitle" style={{ textAlign: 'center' }} accessibilityRole="header">{t(`onboarding.${key}Title`)}</T>
            <T v="body" color={colors.textSecondary} style={{ textAlign: 'center', maxWidth: 360 }}>{t(`onboarding.${key}Body`)}</T>
          </View>
        )}
      />
      <View style={st.dots} accessibilityLabel={`Page ${i + 1} of ${SLIDES.length}`}>
        {SLIDES.map((s, k) => <View key={s.key} style={[st.dot, k === i && st.dotOn]} />)}
      </View>
      <View style={{ paddingHorizontal: space.xxl, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        <PrimaryButton label={last ? t('onboarding.start') : t('onboarding.next')} onPress={next} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xxxl, gap: space.lg },
  art: { width: 168, height: 168, borderRadius: 84, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.xxl },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.sm, marginVertical: space.xxl },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { width: 24, backgroundColor: colors.primary },
});
