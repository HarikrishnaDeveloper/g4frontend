export type Student = { id: string; email: string; name: string | null; photoUrl: string | null };

export type Tokens = { accessToken: string; expiresIn: number; refreshToken: string };

export type SignInResult = Tokens & { user: Student; isNewUser: boolean };
