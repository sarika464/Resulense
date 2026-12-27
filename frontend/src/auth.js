const AUTH_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
const PUBLIC_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
const SESSION_KEY = "resulense-auth-session";

export const authConfigured = Boolean(AUTH_URL && PUBLIC_KEY);
const PROVIDERS = {
  google: import.meta.env.VITE_SUPABASE_GOOGLE_ENABLED === "true",
  github: import.meta.env.VITE_SUPABASE_GITHUB_ENABLED === "true",
};
export const providerReady = (provider) => Boolean(PROVIDERS[provider]);

function authHeaders(accessToken) {
  return {
    apikey: PUBLIC_KEY,
    "Content-Type": "application/json",
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };
}

async function authRequest(path, options = {}) {
  if (!authConfigured) throw new Error("Sign-in is not configured yet. Add the Supabase URL and public key to frontend/.env.local.");
  const response = await fetch(`${AUTH_URL}/auth/v1${path}`, {
    ...options,
    headers: { ...authHeaders(), ...options.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.msg || body.message || body.error_description || body.error || "Authentication could not be completed.");
  }
  return body;
}

function saveSession(session) {
  if (!session?.access_token || !session?.refresh_token) return null;
  const saved = {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at || Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600),
    user: session.user || null,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(saved));
  return saved;
}

export async function restoreSession() {
  if (!authConfigured) return null;
  const hash = new URLSearchParams(window.location.hash.slice(1));
  if (hash.has("access_token") && hash.has("refresh_token")) {
    const session = saveSession({
      access_token: hash.get("access_token"),
      refresh_token: hash.get("refresh_token"),
      expires_in: hash.get("expires_in"),
    });
    window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.search}`);
    try {
      const user = await authRequest("/user", { headers: authHeaders(session.access_token) });
      return saveSession({ ...session, user });
    } catch {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
  }

  let session;
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch { session = null; }
  if (!session?.refresh_token) return null;
  if (session.expires_at > Math.floor(Date.now() / 1000) + 30) {
    try {
      const user = await fetch(`${AUTH_URL}/auth/v1/user`, { headers: authHeaders(session.access_token) });
      if (user.ok) return { ...session, user: await user.json() };
    } catch { /* refresh below */ }
  }
  try {
    const refreshed = await authRequest("/token?grant_type=refresh_token", {
      method: "POST",
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    return saveSession(refreshed);
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export async function signIn(email, password) {
  const result = await authRequest("/token?grant_type=password", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return saveSession(result);
}

export async function signUp(email, password) {
  const redirectTo = `${window.location.origin}/auth/callback`;
  const result = await authRequest(`/signup?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return result.access_token ? saveSession(result) : result;
}

export function resendSignupConfirmation(email) {
  const redirectTo = `${window.location.origin}/auth/callback`;
  return authRequest(`/resend?type=signup&redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function signInWithProvider(provider) {
  if (!authConfigured) throw new Error("Sign-in is not configured yet. Add the Supabase URL and public key to frontend/.env.local.");
  if (!providerReady(provider)) throw new Error(`${provider} sign-in needs OAuth credentials in your Supabase provider settings first.`);
  const redirectTo = `${window.location.origin}/auth/callback`;
  const query = new URLSearchParams({ provider, redirect_to: redirectTo, response_type: "token" });
  window.location.assign(`${AUTH_URL}/auth/v1/authorize?${query.toString()}`);
}

export async function signOut(session) {
  try {
    if (session?.access_token && authConfigured) {
      await fetch(`${AUTH_URL}/auth/v1/logout`, {
        method: "POST",
        headers: authHeaders(session.access_token),
      });
    }
  } finally {
    localStorage.removeItem(SESSION_KEY);
  }
}
