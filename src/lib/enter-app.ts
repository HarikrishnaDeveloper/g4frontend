import { router } from 'expo-router';

import { finishOnboarding, getStore } from './store';

/** Where a student goes after signing up or signing in. */
export function enterApp(next?: 'pricing') {
  if (next === 'pricing') {
    finishOnboarding();
    if (router.canDismiss()) router.dismissAll();
    router.replace('/pricing');
    return;
  }
  if (getStore().onboarded) return router.dismissTo('/account');
  finishOnboarding();
  if (router.canDismiss()) router.dismissAll();
  router.replace('/pricing');
}
