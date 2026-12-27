import { router } from 'expo-router';

import { finishOnboarding, getStore } from './store';

/** Where a student goes after signing in: back to the account screen, or into the app the first time. */
export function enterApp() {
  if (getStore().onboarded) return router.dismissTo('/account');
  finishOnboarding();
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}
