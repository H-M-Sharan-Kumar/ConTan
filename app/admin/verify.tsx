import { ClipboardCheck, ExternalLink } from 'lucide-react-native';
import { Linking, View } from 'react-native';
import { ReviewActions } from '@/components/admin';
import { EmptyState, LoadingState, ProfileAvatar, Screen, StackHeader } from '@/components/basics';
import { AchievementCard } from '@/components/cards';
import { Card, PlainButton, T } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { timeAgo } from '@/lib/format';
import { useRequireAdmin } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { certificateUrl, getQueue, review, type PendingAchievement } from '@/services/admin';

export default function VerifyQueue() {
  const user = useRequireAdmin();
  const { data, setData, refreshing, reload } = useLoad(() => (user ? getQueue() : Promise.resolve([])), [user]);

  const done = (a: PendingAchievement) => setData((data ?? []).filter((x) => x.id !== a.id));
  async function openProof(a: PendingAchievement) {
    const url = await certificateUrl(a.proof_url).catch(() => null);
    if (url) Linking.openURL(url);
    else if (typeof window !== 'undefined') window.alert('Sample certificate: not available in demo mode.');
  }

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title="Verification queue" />
      <Screen refreshing={refreshing} onRefresh={reload}>
        {!data ? <LoadingState /> : data.length === 0 ? (
          <EmptyState icon={<ClipboardCheck size={28} color={colors.primary} />} title="All caught up" body="New submissions from students appear here." />
        ) : (
          <>
            <T v="footnote" color={colors.textSecondary}>{data.length} waiting · oldest first. Points are calculated by the server when you approve.</T>
            {data.map((a) => (
              <Card key={a.id} style={{ gap: space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <ProfileAvatar name={a.student.full_name} size={40} />
                  <View style={{ flex: 1 }}>
                    <T v="headline">{a.student.full_name}</T>
                    <T v="footnote" color={colors.textTertiary}>{[a.student.usn, a.student.branch_code].filter(Boolean).join(' · ')} · {timeAgo(a.created_at)}</T>
                  </View>
                </View>
                <AchievementCard a={a} showStatus={false} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  <PlainButton compact label="View certificate" icon={<ExternalLink size={16} color={colors.primary} />} onPress={() => openProof(a)} />
                  {a.event_link && <PlainButton compact label="Event page" icon={<ExternalLink size={16} color={colors.primary} />} onPress={() => Linking.openURL(a.event_link!)} />}
                </View>
                <ReviewActions needsReason approveLabel="Verify"
                  onApprove={async () => { await review(a, 'verified'); done(a); }}
                  onReject={async (reason) => { await review(a, 'rejected', reason); done(a); }} />
              </Card>
            ))}
          </>
        )}
      </Screen>
    </View>
  );
}
