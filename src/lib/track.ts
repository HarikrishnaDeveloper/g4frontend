import Constants, { ExecutionEnvironment } from 'expo-constants';

/** Counts the answers to the first questions in Firebase Analytics, without anything that names the student. */
export async function trackOnboarding(answers: Record<string, string>) {
  // Expo Go does not contain the native Firebase code; importing it there crashes.
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;
  try {
    const { getAnalytics, logEvent } = await import('@react-native-firebase/analytics');
    await logEvent(getAnalytics(), 'onboarding_answers', answers);
  } catch (error) {
    console.warn('Could not record the answers', error);
  }
}
