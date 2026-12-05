import { Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EmptyState, FilterTabs, LoadingState, Screen } from '@/components/basics';
import { LeaderboardItem, Podium } from '@/components/cards';
import { Card, T } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useLoad } from '@/lib/useLoad';
import { getLeaderboard } from '@/services/api';
import type { Board, Group } from '@/services/types';

const BRANCHES = ['all', 'AI', 'CS', 'CD', 'EC', 'EE', 'ME', 'CV'] as const;

export default function Leaderboard() {
  const { t } = useTranslation();
  const { user } = useSession();
  const [board, setBoard] = useState<Board>('overall');
  const [group, setGroup] = useState<Group>('senior');
  const [branch, setBranch] = useState<(typeof BRANCHES)[number]>('all');
  const { data, refreshing, reload } = useLoad(() => getLeaderboard(board, group, branch === 'all' ? undefined : branch), [board, group, branch]);

  return (
    <Screen refreshing={refreshing} onRefresh={reload} stickyHeaderIndices={[0]} padded={false}>
      <View style={{ backgroundColor: colors.bg, padding: space.lg, gap: space.md }}>
        <FilterTabs value={group} onChange={setGroup} options={[{ key: 'junior', label: t('leaderboard.junior') }, { key: 'senior', label: t('leaderboard.senior') }]} />
        <FilterTabs scroll value={board} onChange={setBoard} options={(['overall', 'academic', 'hackathon', 'sports'] as const).map((k) => ({ key: k, label: t(`leaderboard.${k}`) }))} />
        <FilterTabs scroll value={branch} onChange={setBranch} options={BRANCHES.map((b) => ({ key: b, label: b === 'all' ? t('leaderboard.allBranches') : b }))} />
      </View>
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.xxxl * 2, gap: space.md }}>
        {!data ? <LoadingState /> : data.length === 0 ? (
          <EmptyState icon={<Trophy size={28} color={colors.primary} />} title={t('leaderboard.empty')} body={t('leaderboard.emptyBody')} />
        ) : (
          <>
            <Card style={{ paddingBottom: 0, overflow: 'hidden' }}><Podium rows={data.slice(0, 3)} board={board} /></Card>
            {data.length > 3 && (
              <Card style={{ padding: space.xs }}>
                {data.slice(3).map((r, i) => <LeaderboardItem key={r.student_id} r={r} board={board} rank={i + 4} highlight={r.student_id === user?.id} />)}
              </Card>
            )}
            <T v="footnote" color={colors.textTertiary} style={{ textAlign: 'center' }}>Only verified achievements count.</T>
          </>
        )}
      </View>
    </Screen>
  );
}
