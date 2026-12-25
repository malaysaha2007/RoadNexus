import type { Profile } from "../types/profile";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform, Alert, AppState } from "react-native";
import { fetch } from "expo/fetch";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useFocusEffect } from "expo-router";
import { backgroundLock, clearLockState, loadLock, locked } from "./appLock";

const host = Platform.OS === "web" ? globalThis.location?.hostname :
  Constants.expoConfig?.hostUri?.split(":")[0];
const base = process.env.EXPO_PUBLIC_API_URL || "http://" + (host || "127.0.0.1") + ":8010";
const key = "roadnexus.device.v1";
const web = Platform.OS === "web";
const sessionKey = "roadnexus.session.v2";
const idleMs = 7 * 24 * 60 * 60 * 1000;
type Session = { token: string; email: string; lastActive: number };
let session: Session | undefined;
let restoringToken: string | undefined;
let storageQueue = Promise.resolve();
let restoring: Promise<void> | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useAccount() {
  return useSyncExternalStore(subscribe, () => session?.email, () => undefined);
}
// Web stores only a marker. The browser manages the HttpOnly JWT cookie.
function persist(token?: string, email = session?.email) {
  const operation = storageQueue.then(async () => {
    if (web) {
      if (token) localStorage.setItem(sessionKey, "cookie");
      else localStorage.removeItem(sessionKey);
    } else if (token) {
      await SecureStore.setItemAsync(sessionKey, JSON.stringify({email, token}));
    } else {
      await SecureStore.deleteItemAsync(sessionKey);
    }
  });
  storageQueue = operation.catch(() => undefined);
  return operation;
}

function closeSession() {
  clearTimeout(expiry);
  session = undefined;
  clearLockState();
  listeners.forEach(listener => listener());
  return persist();
}

function scheduleExpiry(current: Session) {
  clearTimeout(expiry);
  expiry = setTimeout(() => {
    if (current === session) void closeSession().catch(() => undefined);
  }, Math.max(0, current.lastActive + idleMs - Date.now()));
}

async function activate(email: string, token: string) {
  const current = { email, token, lastActive: Date.now() };
  await persist(token, email);
  session = current;
  scheduleExpiry(current);
  listeners.forEach(listener => listener());
}

async function restoreSession() {
  await storageQueue;
  const stored = web ? localStorage.getItem(sessionKey) : await SecureStore.getItemAsync(sessionKey);
  if (!stored) return;
  // Older installations stored the JWT alone, before App Lock existed.
  const { email, token } = !web && stored.startsWith("{") ? JSON.parse(stored) : { token: stored };
  restoringToken = token;
  try {
    if (email && !(await loadLock(email, true))) return;
    // A native request can stay pending even after its abort signal fires.
    const result = await checkSavedSession(token);
    if (result.email !== email && !(await loadLock(result.email, true))) return;
    await activate(result.email, web ? "cookie" : result.token ?? token);
  } catch (error) {
    if (!(error instanceof SessionExpired)) throw error;
    await closeSession();
  } finally {
    restoringToken = undefined;
  }
}

class StartupError extends Error {}
const sessionTimeout = 20000;
async function checkSavedSession(token: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request<{email:string; token?:string}>("/auth/session", "GET", token),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new StartupError("The server took too long to respond.")), sessionTimeout);
      }),
    ]);
  } catch (error) {
    if (error instanceof SessionExpired || error instanceof StartupError) throw error;
    throw new StartupError("Could not reach the session service at " + base + ". Check your Wi-Fi.");
  } finally {
    clearTimeout(timer);
  }
}

export function useSessionStartup() {
  const [status, setStatus] = useState<"loading" | "ready" | "offline">("loading");
  const [message, setMessage] = useState("");
  // Keep a single restore in flight if device storage itself stalls.
  useEffect(() => {
    if (status !== "loading") return;
    const timer = setTimeout(() => {
      setMessage("Startup stalled. Close and reopen the app.");
      setStatus("offline");
    }, sessionTimeout + 5000);
    return () => clearTimeout(timer);
  }, [status]);
  const start = useCallback(() => {
    restoring ??= restoreSession().finally(() => { restoring = undefined; });
    restoring.then(() => setStatus("ready"), error => {
      setMessage(error instanceof StartupError ? error.message : "Could not restore local account data. Reopen the app.");
      setStatus("offline");
    });
  }, []);
  useEffect(() => {
    start();
    const listener = AppState.addEventListener("change", state => {
      if (state === "background") backgroundLock();
      if (state === "active" && session && !locked()) {
        void api("/auth/session").catch(() => undefined);
      }
    });
    return () => listener.remove();
  }, [start]);
  return { status, message, retry: () => { setStatus("loading"); start(); } };
}

class SessionExpired extends Error {}

let lastTouchCheck = 0;
export function recordInteraction() {
  const now = Date.now();
  if (!session || locked() || now - Math.max(session.lastActive, lastTouchCheck) < 60000) return;
  lastTouchCheck = now;
  void api("/auth/session").catch(() => undefined);
}

export class AccountRedirect extends Error {
  constructor(public mode: "signup" | "signin", message: string) {
    super(message);
  }
}

async function request<T>(path: string, method: string, token?: string, data?: unknown): Promise<T> {
  const current = session;
  const started = Date.now();
  const controller = new AbortController();
  // Avoid holding the launch screen for the full upload timeout if the API is offline.
  const timer = setTimeout(() => controller.abort(), path === "/auth/session" ? sessionTimeout : 45000);
  try {
    const headers: Record<string,string> = {};
    if (web) headers["X-RoadNexus-Web"] = "1";
    else if (token) headers.Authorization = "Bearer " + token;
    if (data && !(data instanceof FormData)) headers["Content-Type"] = "application/json";
    const response = await fetch(base + path, {
      method, headers, signal: controller.signal, credentials: web ? "include" : "omit",
      body: data instanceof FormData ? data : JSON.stringify(data),
    });
    if (!response.ok) {
      if (path === "/auth/session" && response.status !== 401) {
        throw new StartupError(response.status === 503 ? "The database is unavailable. Try again shortly." :
          "Session service returned HTTP " + response.status + ".");
      }
      if (!token && path.startsWith("/auth/") && response.status !== 422) {
        const result = await response.json();
        if (response.status === 404 || response.status === 409)
          throw new AccountRedirect(response.status === 404 ? "signup" : "signin", result.detail);
        throw new Error(typeof result.detail === "string" ? result.detail : "Unable to sign in.");
      }
      if (response.status === 401) {
        if (token && current && session === current && current.token === token) await closeSession();
        throw new SessionExpired("Sign in again.");
      }
      if (path.startsWith("/reports")) {
        const problem = await response.json().catch(() => null);
        throw new Error(typeof problem?.detail === "string" ? problem.detail : "Could not process report. Check the photo and location.");
      }
      if (path.startsWith("/profile") && response.status !== 422) {
        const result = await response.json();
        throw new Error(typeof result.detail === "string" ? result.detail : "Unable to update your profile.");
      }
      if (response.status === 429) throw new Error("Too many attempts. Please wait a few minutes.");
      if (response.status === 413) throw new Error("Select up to five files totaling 25 MB or less.");
      if (response.status === 422) throw new Error("Check your inputs and try again.");
      throw new Error("RoadNexus returned error " + response.status);
    }
    const refreshed = response.headers.get("X-Session-Token");
    if (path !== "/reports/drafts" && path !== "/notifications/sync" && path !== "/prototypes" && !path.startsWith("/road/") && token && current && current === session && started >= current.lastActive) {
      current.lastActive = started;
      scheduleExpiry(current);
      if (!web && refreshed && refreshed !== current.token) {
        current.token = refreshed;
        await persist(refreshed);
      }
    }
    const result = await response.json();
    if (!web && path === "/auth/session" && refreshed) result.token = refreshed;
    return result;
  } finally {
    clearTimeout(timer);
  }
}

export function sendCode(email: string, mode: "signup" | "signin") {
  return request<{sent: boolean}>("/auth/send", "POST", undefined, { email, mode });
}

export async function signIn(email: string, code: string, profile?: Profile) {
  const legacy = Platform.OS === "web" ? localStorage.getItem(key) :
    await SecureStore.getItemAsync(key);
  const { token, email: verifiedEmail } = await request<{token:string | null; email:string}>("/auth/verify", "POST", undefined,
    { email, code, legacy, profile, mode: profile ? "signup" : "signin" });
  if (!web && !token) throw new Error("No session received. Please sign in again.");
  await loadLock(verifiedEmail, false);
  await activate(verifiedEmail, token ?? "cookie");
}

export async function signOut() {
  const token = session?.token ?? restoringToken;
  await closeSession();
  if (token) {
    try { await request("/auth/logout", "POST", token); }
    catch { notify("Signed out locally", "Server sign-out could not be confirmed."); }
  }
}

export async function api<T>(path: string, method = "GET", data?: unknown) {
  if (!session) throw new Error("Sign in first.");
  return request<T>(path, method, session.token, data);
}

export function notify(title: string, message: string) {
  if (Platform.OS === "web") window.alert(title + "\n" + message);
  else Alert.alert(title, message);
}

export function failure(error: unknown) {
  notify("Could not save", error instanceof Error ? error.message : "Check your connection.");
}

export function useRecord<T>(path: string, retryDelayMs?: number) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  const requestId = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);

  const refresh = useCallback(async () => {
    const currentRequest = ++requestId.current;

    if (retryTimer.current !== null) {
      clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }

    if (path.startsWith("/dashboard?")) {
      setData(undefined);
    }

    setLoading(true);
    setError(false);

    try {
      const value = await api<T>(path);

      if (requestId.current !== currentRequest) return;
      setData(value);
    } catch {
      if (requestId.current !== currentRequest) return;

      setError(true);

      if (retryDelayMs && retryDelayMs > 0) {
        retryTimer.current = setTimeout(() => {
          retryTimer.current = null;
          void refreshRef.current?.();
        }, retryDelayMs);
      }
    } finally {
      if (requestId.current === currentRequest) {
        setLoading(false);
      }
    }
  }, [path, retryDelayMs]);

  useFocusEffect(
    useCallback(() => {
      refreshRef.current = refresh;
      void refresh();

      return () => {
        refreshRef.current = null;
        requestId.current += 1;

        if (retryTimer.current !== null) {
          clearTimeout(retryTimer.current);
          retryTimer.current = null;
        }
      };
    }, [refresh])
  );

  return {
    data,
    setData,
    error,
    loading,
    refresh,
    retry: () => {
      void refresh();
    },
  };
}
