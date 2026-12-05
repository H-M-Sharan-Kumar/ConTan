import { useFocusEffect, useRouter } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Bell, CalendarDays, GraduationCap, House, Newspaper, Trophy, Users } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, MIN_TOUCH, radius, space } from '@/constants/theme';
import { LANGUAGES, setLanguage } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { getNotifications } from '@/services/api';
import { ProfileAvatar } from './basics';
import { IconButton, PrimaryButton, T } from './ui';

// Brand header for the five top-level tabs: mark, language, notifications, profile.
export function AppHeader() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const [unread, setUnread] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!user) return setUnread(0);
    getNotifications().then((n) => setUnread(n.filter((x) => !x.is_read).length));
  }, [user]));

  const idx = LANGUAGES.findIndex((l) => l.code === i18n.language);
  const lang = LANGUAGES[Math.max(0, idx)];
  const next = LANGUAGES[(Math.max(0, idx) + 1) % LANGUAGES.length];

  return (
    <View style={[st.header, { paddingTop: insets.top + space.xs }]}>
      <View style={st.brand}>
        <View style={st.mark}><GraduationCap size={20} color="#fff" strokeWidth={2.2} /></View>
        <View style={{ flexShrink: 1 }}>
          <T v="headline" numberOfLines={1}>{t('app.name')}</T>
          <T v="caption" color={colors.textTertiary} numberOfLines={1}>BITM · {t('app.motto')}</T>
        </View>
      </View>
      <View style={st.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('common.language')}: ${lang.label}. Switch to ${next.label}`}
          onPress={() => setLanguage(next.code)} style={st.lang}>
          <T v="caption" color={colors.primary}>{lang.label}</T>
        </Pressable>
        {user ? (
          <>
            <IconButton label={t('common.notifications')} badge={unread} onPress={() => router.push('/notifications')}>
              <Bell size={22} color={colors.text} />
            </IconButton>
            <Pressable accessibilityRole="button" accessibilityLabel={t('profile.me')} onPress={() => router.push('/me')} style={st.avatarBtn}>
              <ProfileAvatar name={user.full_name} url={user.avatar_url} size={34} />
            </Pressable>
          </>
        ) : (
          <PrimaryButton compact label={t('common.login')} onPress={() => router.push('/login')} />
        )}
      </View>
    </View>
  );
}

const ICONS = { index: House, leaderboard: Trophy, feed: Newspaper, events: CalendarDays, teams: Users } as const;
const LABELS = { index: 'tabs.home', leaderboard: 'tabs.leaderboard', feed: 'tabs.feed', events: 'tabs.events', teams: 'tabs.teams' } as const;

export function BottomNavigation({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[st.tabs, { paddingBottom: Math.max(insets.bottom, space.sm) }]}>
      {state.routes.map((route, i) => {
        const name = route.name as keyof typeof ICONS;
        const Icon = ICONS[name];
        if (!Icon) return null;
        const on = state.index === i;
        const color = on ? colors.primary : colors.textTertiary;
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t(LABELS[name])}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!on && !e.defaultPrevented) navigateToTab(route.key);
            }}
            style={st.tab}>
            <View style={[st.tabIcon, on && { backgroundColor: colors.primarySoft }]}>
              <Icon size={22} color={color} strokeWidth={on ? 2.4 : 2} />
            </View>
            <T v="caption" color={color} numberOfLines={1} style={{ fontSize: 11, fontWeight: on ? '700' : '500' }}>{t(LABELS[name])}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingBottom: space.sm, backgroundColor: colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: space.sm },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  mark: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  lang: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: space.sm, alignItems: 'center', justifyContent: 'center' },
  avatarBtn: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: MIN_TOUCH },
  tabIcon: { width: 52, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
