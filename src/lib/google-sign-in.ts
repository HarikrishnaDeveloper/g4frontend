import Constants, { ExecutionEnvironment } from 'expo-constants';

import { SignInError } from './sign-in-error';

/** Expo Go does not contain the native Google and Firebase code. */
export const googleSignInAvailable = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

const codeOf = (error: unknown) => String((error as { code?: unknown } | null)?.code ?? '');

/**
 * Shows Google's account chooser, signs in to Firebase and returns the Firebase
 * ID token, or null if the student closed the chooser.
 */
export async function getFirebaseIdToken(): Promise<string | null> {
  const webClientId = Constants.expoConfig?.extra?.googleWebClientId as string | undefined;
  if (!webClientId) throw new SignInError('not-configured', 'google-services.json has no web OAuth client');

  // Loaded here, not at the top, because importing them in Expo Go crashes.
  const { GoogleSignin, statusCodes } = await import('@react-native-google-signin/google-signin');
  const { getAuth, getIdToken, GoogleAuthProvider, signInWithCredential, signOut } = await import(
    '@react-native-firebase/auth'
  );

  try {
    GoogleSignin.configure({ webClientId });
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (response.type !== 'success') return null;
    if (!response.data.idToken) throw new SignInError('not-configured', 'Google returned no ID token');

    const credential = GoogleAuthProvider.credential(response.data.idToken);
    const { user } = await signInWithCredential(getAuth(), credential);
    return await getIdToken(user);
  } catch (error) {
    if (error instanceof SignInError) throw error;
    const code = codeOf(error);
    if (code === statusCodes.IN_PROGRESS) return null;
    if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new SignInError('play-services', error);
    // Google's own status codes: 7 is no network, 10 a wrong package name, fingerprint or client ID.
    if (code === '7' || code === 'NETWORK_ERROR' || code === 'auth/network-request-failed') {
      throw new SignInError('network', error);
    }
    if (code === '10' || code === 'DEVELOPER_ERROR' || code === 'auth/operation-not-allowed') {
      throw new SignInError('not-configured', error);
    }
    if (code === 'auth/user-disabled') throw new SignInError('disabled', error);
    throw new SignInError('unknown', error);
  } finally {
    // From here on our own backend session is the only one, so nothing is left
    // signed in behind it and the account chooser appears again next time.
    await Promise.allSettled([signOut(getAuth()), GoogleSignin.signOut()]);
  }
}
