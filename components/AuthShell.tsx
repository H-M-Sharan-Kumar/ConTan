import { GraduationCap } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space } from '@/constants/theme';
import { T } from './ui';

// Shared frame for Login and Signup: brand block, then a keyboard-aware form.
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[st.wrap, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xxl }]}>
        <View style={st.brand}>
          <View style={st.mark}><GraduationCap size={34} color="#fff" strokeWidth={2} /></View>
          <T v="title2" color={colors.primary}>{t('app.name')}</T>
          <T v="footnote" color={colors.textSecondary} style={{ textAlign: 'center' }}>{t('app.tagline')}</T>
        </View>
        <View style={{ gap: space.xs }}>
          <T v="largeTitle" accessibilityRole="header">{title}</T>
          <T v="callout" color={colors.textSecondary}>{subtitle}</T>
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  wrap: { flexGrow: 1, paddingHorizontal: space.xxl, gap: space.xl, maxWidth: 480, width: '100%', alignSelf: 'center' },
  brand: { alignItems: 'center', gap: space.xs, marginBottom: space.sm },
  mark: { width: 64, height: 64, borderRadius: radius.lg + 2, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
});
