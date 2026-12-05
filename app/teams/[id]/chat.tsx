import { useLocalSearchParams } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState, LoadingState, StackHeader } from '@/components/basics';
import { Composer } from '@/components/Composer';
import { T } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { useRequireUser } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getMessages, getTeam, onTeamMessage, sendMessage } from '@/services/api';

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function TeamChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const user = useRequireUser();
  const scroll = useRef<ScrollViewInstance>(null);
  const [text, setText] = useState('');
  const { data, setData } = useLoad(async () => {
    const [team, msgs] = await Promise.all([getTeam(id), getMessages(id)]);
    return { team, msgs };
  }, [id]);

  useEffect(() => onTeamMessage(id, (m) => setData((d) => d && { ...d, msgs: [...d.msgs, m] })), [id, setData]);

  if (!data || !user) return <View style={{ flex: 1 }}><StackHeader title={t('teams.chat')} /><LoadingState /></View>;
  const member = data.team?.members.some((m) => m.user_id === user.id);
  const names = new Map(data.team?.members.map((m) => [m.user_id, m.full_name]));

  async function send() {
    const body = text.trim();
    if (!body) return;
    setText('');
    const m = await sendMessage(id, body, user!.full_name);
    setData((d) => d && { ...d, msgs: d.msgs.some((x) => x.id === m.id) ? d.msgs : [...d.msgs, m] });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StackHeader title={data.team?.title ?? t('teams.chat')} />
      {!member ? (
        <EmptyState icon={<Lock size={28} color={colors.primary} />} title={t('teams.chatLocked')} />
      ) : (
        <>
          <ScrollView ref={scroll} contentContainerStyle={{ padding: space.lg, gap: space.sm }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
            {data.msgs.map((m) => {
              const mine = m.sender_id === user.id;
              return (
                <View key={m.id} style={[st.bubble, mine ? st.mine : st.theirs]}>
                  {!mine && <T v="caption" color={colors.primary}>{m.sender_name || names.get(m.sender_id)}</T>}
                  <T v="body" color={mine ? '#fff' : colors.text}>{m.body}</T>
                  <T v="caption" color={mine ? '#DCE7FF' : colors.textTertiary} style={{ alignSelf: 'flex-end' }}>{time(m.created_at)}</T>
                </View>
              );
            })}
          </ScrollView>
          <Composer value={text} onChange={setText} onSend={send} placeholder={t('teams.typeMessage')} bottom={insets.bottom} />
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  bubble: { maxWidth: '80%', paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.lg, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 4 },
});
