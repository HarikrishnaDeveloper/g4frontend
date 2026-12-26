import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { PaperTest } from '@/components/papers/paper-test';
import { LoadState } from '@/components/ui/load-state';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import { getDraft } from '@/lib/store';

export default function TestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, reload } = useLoad(id, () => api.paper(id));
  const [draft] = useState(() => getDraft(id));

  // Without a started attempt (e.g. a reloaded web page) there is nothing to resume.
  if (!data || !draft) {
    return <LoadState error={error || !draft} onRetry={reload} onBack={() => router.replace({ pathname: '/paper/[id]', params: { id } })} />;
  }
  return <PaperTest paper={data} initial={draft} />;
}
