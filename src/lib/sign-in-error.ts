const MESSAGES = {
  network: 'No connection. Check your internet and try again.',
  server: 'Our server could not do that right now. Please try again in a moment.',
  'invalid-login': 'Incorrect email or password.',
  unverified: 'Confirm your email before signing in.',
  'rate-limited': 'Too many attempts. Please wait a while and try again.',
  'play-services': 'Google Play services is missing or out of date on this phone. Update it and try again.',
  'not-configured': 'Google sign-in is not set up correctly in this version of the app.',
  disabled: 'This account has been disabled.',
  unknown: 'Could not sign in. Please try again.',
} as const;

/** A sign-in failure whose message can be shown to the student. */
export class SignInError extends Error {
  constructor(
    readonly reason: keyof typeof MESSAGES,
    cause?: unknown
  ) {
    super(MESSAGES[reason]);
    this.name = 'SignInError';
    if (__DEV__) console.warn(`Sign-in failed (${reason})`, cause);
  }
}

export const messageOf = (error: unknown) => (error instanceof SignInError ? error.message : MESSAGES.unknown);
