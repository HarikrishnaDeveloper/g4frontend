import { router, useLocalSearchParams } from 'expo-router';

import { StageQuiz } from '@/components/stage-quiz';
import { LoadState } from '@/components/ui/load-state';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';

export default function StageScreen() {
  const params = useLocalSearchParams<{ topicId: string; stage: string }>();
  const stage = Number(params.stage);
  const key = `${params.topicId}:${stage}`;
  const { data, error, reload } = useLoad(key, () => api.stage(params.topicId, stage));

  if (!data) return <LoadState error={error} onRetry={reload} onBack={() => router.back()} />;
  // A new key gives every stage a fresh quiz.
  return <StageQuiz key={key} detail={data} />;
}
