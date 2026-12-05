import { Send } from 'lucide-react-native';
import { Pressable, StyleSheet, TextInput, View, type TextStyle } from 'react-native';
import { colors, font, MIN_TOUCH, radius, space } from '@/constants/theme';

// Bottom message bar for comments and team chat.
export function Composer({ value, onChange, onSend, placeholder, bottom }: { value: string; onChange: (v: string) => void; onSend: () => void; placeholder: string; bottom: number }) {
  return (
    <View style={[st.composer, { paddingBottom: Math.max(bottom, space.sm) }]}>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.textTertiary}
        accessibilityLabel={placeholder} multiline maxLength={2000} onSubmitEditing={onSend} blurOnSubmit
        style={[font.body as TextStyle, st.input]} />
      <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!value.trim()} onPress={onSend}
        style={[st.send, !value.trim() && { opacity: 0.4 }]}>
        <Send size={20} color="#fff" />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  input: { flex: 1, maxHeight: 120, minHeight: MIN_TOUCH, backgroundColor: colors.bg, borderRadius: radius.xl, paddingHorizontal: space.lg, paddingVertical: 11, color: colors.text },
  send: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
