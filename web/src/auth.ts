// Demo sign-in for the pilot. This is NOT authentication: the session lives only in this
// browser's localStorage and the API does not check it. Real auth needs server support.
//
// Everyone signs in as one shared demo account, so nobody types (or stores) a real email.
const KEY = "talat.session";

export const DEMO_EMAIL = "demo@talat.example";
export const DEMO_PASSWORD = "talat-demo";

export interface Session {
  email: string;
  signedInAt: string;
}

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    if (session.email !== DEMO_EMAIL) return adoptDemoAccount(session);
    return session;
  } catch {
    return null;
  }
}

export function signIn(): Session {
  const session = { email: DEMO_EMAIL, signedInAt: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(session));
  return session;
}

export function signOut() {
  localStorage.removeItem(KEY);
}

// Sessions from before the shared account used whatever email was typed. Move that browser's
// draft and history to the demo account, then delete every key that holds the old email.
function adoptDemoAccount(old: Session): Session {
  for (const kind of ["draft", "history"]) {
    const from = `talat.${kind}.${old.email}`;
    const to = `talat.${kind}.${DEMO_EMAIL}`;
    const value = localStorage.getItem(from);
    if (value != null && localStorage.getItem(to) == null) localStorage.setItem(to, value);
    localStorage.removeItem(from);
  }
  const session = { email: DEMO_EMAIL, signedInAt: old.signedInAt };
  localStorage.setItem(KEY, JSON.stringify(session));
  return session;
}
