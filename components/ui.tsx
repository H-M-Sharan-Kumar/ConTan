// Primitives: text, buttons, cards, chips, fields. Every other component builds on these.
import { forwardRef, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type PressableProps, type StyleProp, type TextInputProps, type TextInputInstance, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { colors, font, MIN_TOUCH, radius, shadow, space } from '@/constants/theme';

type Variant = keyof typeof font;
export function T({ v = 'body', color = colors.text, style, ...rest }: TextProps & { v?: Variant; color?: string }) {
  return <Text {...rest} style={[font[v] as TextStyle, { color }, style]} maxFontSizeMultiplier={1.6} />;
}

interface ButtonProps extends Omit<PressableProps, 'style'> {
  label: string;
  icon?: ReactNode;
  loading?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}
function Button({ label, icon, loading, compact, disabled, style, kind, ...rest }: ButtonProps & { kind: 'primary' | 'secondary' | 'plain' }) {
  const fg = kind === 'primary' ? colors.onPrimary : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn, compact && s.btnCompact, kind === 'primary' && s.btnPrimary, kind === 'secondary' && s.btnSecondary,
        pressed && (kind === 'primary' ? { backgroundColor: colors.primaryPressed } : { opacity: 0.7 }),
        (disabled || loading) && { opacity: 0.5 }, style,
      ]}
      {...rest}>
      {loading ? <ActivityIndicator color={fg} /> : icon}
      <T v={compact ? 'subhead' : 'headline'} color={fg} numberOfLines={1}>{label}</T>
    </Pressable>
  );
}
export const PrimaryButton = (p: ButtonProps) => <Button kind="primary" {...p} />;
export const SecondaryButton = (p: ButtonProps) => <Button kind="secondary" {...p} />;
export const PlainButton = (p: ButtonProps) => <Button kind="plain" {...p} />;

export function IconButton({ label, children, onPress, badge, style }: { label: string; children: ReactNode; onPress?: () => void; badge?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={badge ? `${label}, ${badge} unread` : label} onPress={onPress}
      style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.6 }, style]}>
      {children}
      {!!badge && (
        <View style={s.badge}><T v="caption" color="#fff" style={{ fontSize: 11, lineHeight: 14 }}>{badge > 9 ? '9+' : badge}</T></View>
      )}
    </Pressable>
  );
}

export function Card({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  if (!onPress) return <View style={[s.card, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }, style]}>
      {children}
    </Pressable>
  );
}

export function Chip({ label, tone = 'neutral', icon }: { label: string; tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger'; icon?: ReactNode }) {
  const map = {
    neutral: [colors.bg, colors.textSecondary], primary: [colors.primarySoft, colors.primary], success: [colors.successSoft, colors.success],
    warning: [colors.warningSoft, colors.warning], danger: [colors.dangerSoft, colors.danger],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[s.chip, { backgroundColor: bg }]}>
      {icon}
      <T v="caption" color={fg}>{label}</T>
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.section}>
      <T v="title2" accessibilityRole="header">{title}</T>
      {action && (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={12} style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}>
          <T v="subhead" color={colors.primary}>{action}</T>
        </Pressable>
      )}
    </View>
  );
}

export const TextField = forwardRef<TextInputInstance, TextInputProps & { label: string; error?: string | null; hint?: string; right?: ReactNode }>(
  function TextField({ label, error, hint, right, style, ...rest }, ref) {
    return (
      <View style={{ gap: space.xs }}>
        <T v="subhead" color={colors.textSecondary}>{label}</T>
        <View style={[s.field, !!error && { borderColor: colors.danger }]}>
          <TextInput ref={ref} accessibilityLabel={label} placeholderTextColor={colors.textTertiary}
            style={[font.body as TextStyle, s.input, style]} {...rest} />
          {right}
        </View>
        {error ? <T v="footnote" color={colors.danger} accessibilityLiveRegion="polite">{error}</T>
          : hint ? <T v="footnote" color={colors.textTertiary}>{hint}</T> : null}
      </View>
    );
  });

export const s = StyleSheet.create({
  btn: { minHeight: 50, borderRadius: radius.md, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  btnCompact: { minHeight: MIN_TOUCH, paddingHorizontal: space.lg, borderRadius: radius.pill },
  btnPrimary: { backgroundColor: colors.primary },
  btnSecondary: { backgroundColor: colors.primarySoft },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  badge: { position: 'absolute', top: 6, right: 4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: colors.surface },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, ...shadow },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xxl, marginBottom: space.xs },
  field: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 50 },
  input: { flex: 1, color: colors.text, paddingVertical: space.md },
});
