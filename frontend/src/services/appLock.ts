import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import * as LocalAuth from "expo-local-authentication";
import Constants from "expo-constants";

type Config = {
  salt: string;
  verifier: string;
  biometric: boolean;
  failures: number;
  retryAt: number;
};
export type Prompt = "unlock" | "enable" | "change" | "disable" | "biometric";
type State = {
  key: string;
  config: Config | null;
  prompt: Prompt | null;
  generation: number;
};

let state: State = { key: "", config: null, prompt: null, generation: 0 };
let recoveryKey = "";
let pending: ((unlocked: boolean) => void) | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const snapshot = () => state;
export function useLock() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

function publish(changes: Partial<State>) {
  state = { ...state, ...changes };
  listeners.forEach(listener => listener());
}

const hash = (value: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);
export const locked = () => state.prompt === "unlock";

export async function loadLock(email: string, restored: boolean) {
  if (Platform.OS === "web") return true;
  const key = "roadnexus.lock." + await hash(email.toLowerCase());
  // Reset only after a new OTP login to the account that requested recovery.
  if (!restored && recoveryKey === key) {
    await SecureStore.deleteItemAsync(key);
    recoveryKey = "";
  }
  const raw = await SecureStore.getItemAsync(key);
  const config: Config | null = raw === null ? null : JSON.parse(raw);
  if (raw !== null && (!config?.salt || !config.verifier)) throw new Error("Cannot read app lock.");
  publish({ key, config, prompt: null });
  if (!restored || !config) return true;
  return new Promise<boolean>(resolve => {
    pending = resolve;
    showPrompt("unlock");
  });
}

export function clearLockState() {
  publish({ key: "", config: null, prompt: null, generation: state.generation + 1 });
  pending?.(false);
  pending = undefined;
}

export function requestRecovery() {
  recoveryKey = state.key;
}

export function showPrompt(prompt: Prompt) {
  if (!state.key || (locked() && prompt !== "unlock")) return;
  publish({ prompt, generation: state.generation + 1 });
}

export function backgroundLock() {
  if (state.config) showPrompt("unlock");
  else if (state.prompt) publish({ prompt: null, generation: state.generation + 1 });
}

export function cancelPrompt() {
  if (!locked()) publish({ prompt: null, generation: state.generation + 1 });
}

async function persist(config: Config | null, generation: number) {
  if (generation !== state.generation || !state.key) return;
  const key = state.key;
  if (config) {
    await SecureStore.setItemAsync(key, JSON.stringify(config), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } else await SecureStore.deleteItemAsync(key);
  if (key !== state.key) return;
  publish({ config });
  if (!config) publish({ prompt: null });
  else if (generation !== state.generation) backgroundLock();
}

export async function verifyPin(pin: string, generation: number) {
  const config = state.config;
  if (!config || generation !== state.generation) return false;
  if (config.retryAt > Date.now()) {
    throw new Error("Try again in " + Math.ceil((config.retryAt - Date.now()) / 1000) + " seconds.");
  }
  if (await hash(config.salt + ":" + pin) !== config.verifier) {
    const failures = config.failures + 1;
    const delay = failures < 5 ? 0 : Math.min(3600, 30 * 2 ** (failures - 5));
    await persist({ ...config, failures, retryAt: Date.now() + delay * 1000 }, generation);
    throw new Error(delay ? "Incorrect PIN. Wait " + delay + " seconds." : "Incorrect PIN. Try again.");
  }
  if (config.failures) await persist({ ...config, failures: 0, retryAt: 0 }, generation);
  return generation === state.generation;
}

async function authenticate(forUnlock = false) {
  if (!(await LocalAuth.hasHardwareAsync()) || !(await LocalAuth.isEnrolledAsync())) {
    throw new Error("Set up fingerprint or face unlock in your phone settings first.");
  }
  if (Platform.OS === "ios" && Constants.executionEnvironment === "storeClient" &&
      (await LocalAuth.supportedAuthenticationTypesAsync()).includes(LocalAuth.AuthenticationType.FACIAL_RECOGNITION)) {
    throw new Error("Face ID needs a RoadNexus development build. Use your PIN in Expo Go.");
  }
  const result = await LocalAuth.authenticateAsync({
    promptMessage: "Unlock RoadNexus",
    disableDeviceFallback: true,
    biometricsSecurityLevel: "strong",
    fallbackLabel: "",
    cancelLabel: forUnlock ? "Use app PIN" : "Cancel",
  });
  if (!result.success && forUnlock &&
      ["user_cancel", "system_cancel", "app_cancel", "user_fallback"].includes(result.error)) {
    return false;
  }
  if (!result.success) throw new Error("Biometric check did not finish. Try again or use your PIN.");
  return true;
}

export async function unlock(generation: number, pin?: string) {
  if (!locked() || generation !== state.generation || !state.config) return false;
  if (pin === undefined) {
    if (!state.config.biometric || !await authenticate(true)) return false;
  } else if (!await verifyPin(pin, generation)) return false;
  if (generation !== state.generation) return false;
  publish({ prompt: null });
  pending?.(true);
  pending = undefined;
  return true;
}

export async function savePin(pin: string, generation: number) {
  if (!/^[0-9]{6}$/.test(pin)) throw new Error("Use a six-digit PIN.");
  const salt = Crypto.randomUUID();
  const verifier = await hash(salt + ":" + pin);
  await persist({ salt, verifier, failures: 0, retryAt: 0, biometric: state.config?.biometric ?? false }, generation);
  if (generation === state.generation) cancelPrompt();
}

export async function updateMethod(generation: number) {
  const { config, prompt } = state;
  if (!config || generation !== state.generation) return;
  if (prompt === "disable") await persist(null, generation);
  if (prompt === "biometric") {
    if (!config.biometric) await authenticate();
    await persist({ ...config, biometric: !config.biometric }, generation);
  }
  if (generation === state.generation) cancelPrompt();
}
