import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { StageQuiz } from '@/components/stage-quiz';
import { LoadState } from '@/components/ui/load-state';
import { useLoad } from '@/hooks/use-load';
import { canOpenStage, useAccess } from '@/lib/access';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';

export default function StageScreen() {
  const params = useLocalSearchParams<{ topicId: string; stage: string }>();
  const stage = Number(params.stage);
  const key = `${params.topicId}:${stage}`;
  const { stars } = useStore();
  const { isPremium, freeStageLimit } = useAccess();
  const allowed = canOpenStage(params.topicId, stage, stars, isPremium, freeStageLimit);
  const { data, error, reload } = useLoad(key, () => api.stage(params.topicId, stage));

  if (!allowed) return <Redirect href="/pricing" />;
  if (!data) return <LoadState error={error} onRetry={reload} onBack={() => router.back()} />;
  // A new key gives every stage a fresh quiz.
  return <StageQuiz key={key} detail={data} />;
}
