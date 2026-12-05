import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ChevronLeft, Image as ImageIcon, Search, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View, type ScrollViewProps, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, MIN_TOUCH, radius, space } from '@/constants/theme';
import { initials } from '@/lib/format';
import { IconButton, PrimaryButton, T } from './ui';

export function ProfileAvatar({ name, url, size = 44, ring }: { name: string; url?: string | null; size?: number; ring?: string }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={name}
      style={[box, st.avatar, ring ? { borderWidth: 2.5, borderColor: ring } : null]}>
      {url ? <Image source={url} style={box} contentFit="cover" />
        : <T v="headline" color={colors.primary} style={{ fontSize: size * 0.36, lineHeight: size * 0.44 }}>{initials(name)}</T>}
    </View>
  );
}

// Stand-in for photos we don't have yet: tinted block + icon + caption, never fake imagery.
export function MediaPlaceholder({ caption, height = 200, rounded = true, icon }: { caption?: string; height?: number; rounded?: boolean; icon?: ReactNode }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={caption ?? 'Image'}
      style={[st.media, { height }, rounded && { borderRadius: radius.md }]}>
      {icon ?? <ImageIcon size={32} color={colors.primary} strokeWidth={1.5} />}
      {caption && <T v="footnote" color={colors.textSecondary} style={{ textAlign: 'center' }}>{caption}</T>}
    </View>
  );
}

export function EmptyState({ icon, title, body, action, onAction }: { icon: ReactNode; title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={st.empty}>
      <View style={st.emptyIcon}>{icon}</View>
      <T v="headline" style={{ textAlign: 'center' }}>{title}</T>
      {body && <T v="callout" color={colors.textSecondary} style={{ textAlign: 'center' }}>{body}</T>}
      {action && <PrimaryButton compact label={action} onPress={onAction} style={{ marginTop: space.sm }} />}
    </View>
  );
}

export function LoadingState({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <View style={st.empty} accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.primary} />
      <T v="footnote" color={colors.textTertiary}>{label ?? t('common.loading')}</T>
    </View>
  );
}

export function SearchBar({ value, onChangeText, placeholder }: { value: string; onChangeText: (v: string) => void; placeholder: string }) {
  return (
    <View style={st.search}>
      <Search size={18} color={colors.textTertiary} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.textTertiary}
        accessibilityLabel={placeholder} returnKeyType="search" autoCorrect={false}
        style={[font.body as TextStyle, { flex: 1, color: colors.text, paddingVertical: 10 }]} />
      {!!value && (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => onChangeText('')} hitSlop={12}>
          <X size={18} color={colors.textTertiary} />
        </Pressable>
      )}
    </View>
  );
}

// Segmented control: equal-width options, the selected one raised.
export function FilterTabs<K extends string>({ options, value, onChange, scroll }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void; scroll?: boolean }) {
  const items = options.map((o) => {
    const on = o.key === value;
    return (
      <Pressable key={o.key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.key)}
        style={[scroll ? st.pill : st.seg, on && (scroll ? st.pillOn : st.segOn)]}>
        <T v="subhead" color={on ? (scroll ? colors.onPrimary : colors.text) : colors.textSecondary} numberOfLines={1}>{o.label}</T>
      </Pressable>
    );
  });
  if (scroll) {
    return <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={{ gap: space.sm, paddingVertical: 2 }}>{items}</ScrollView>;
  }
  return <View accessibilityRole="tablist" style={st.segWrap}>{items}</View>;
}

// Stack screen header: back chevron + title + optional trailing actions.
export function StackHeader({ title, right, transparent }: { title?: string; right?: ReactNode; transparent?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
    <View style={[st.stackHeader, { paddingTop: insets.top }, transparent && { backgroundColor: 'transparent', borderBottomWidth: 0 }]}>
      <IconButton label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
        <ChevronLeft size={26} color={transparent ? '#fff' : colors.primary} />
      </IconButton>
      <T v="headline" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }} color={transparent ? '#fff' : colors.text} accessibilityRole="header">{title ?? ''}</T>
      <View style={{ minWidth: MIN_TOUCH, flexDirection: 'row', justifyContent: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function Screen({ children, refreshing, onRefresh, padded = true, ...rest }: ScrollViewProps & { refreshing?: boolean; onRefresh?: () => void; padded?: boolean }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[padded && { padding: space.lg, paddingBottom: space.xxxl * 2 }, { gap: space.md }]}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
      {...rest}>
      {children}
    </ScrollView>
  );
}

export function Footer() {
  const { t } = useTranslation();
  return <T v="footnote" color={colors.textTertiary} style={{ textAlign: 'center', marginTop: space.xxl, paddingHorizontal: space.md }}>{t('home.credits')}</T>;
}

const st = StyleSheet.create({
  avatar: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  media: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.lg },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: space.xxxl * 1.5, paddingHorizontal: space.xxl, gap: space.sm },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: space.md, borderWidth: 1, borderColor: colors.border, minHeight: MIN_TOUCH },
  segWrap: { flexDirection: 'row', backgroundColor: '#E9EDF5', borderRadius: radius.md, padding: 3 },
  seg: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, paddingHorizontal: space.sm },
  segOn: { backgroundColor: colors.surface, shadowColor: '#0B1B3F', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  pill: { minHeight: 36, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, justifyContent: 'center' },
  pillOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  stackHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs, paddingBottom: space.xs, backgroundColor: colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
