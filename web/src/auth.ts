// Demo sign-in for the pilot. This is NOT authentication: the session lives only in this
// browser's localStorage and the API does not check it. Real auth needs server support.
const KEY = "talat.session";

export interface Session {
  email: string;
  signedInAt: string;
}

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function signIn(email: string): Session {
  const session = { email: email.trim().toLowerCase(), signedInAt: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(session));
  return session;
}

export function signOut() {
  localStorage.removeItem(KEY);
}
