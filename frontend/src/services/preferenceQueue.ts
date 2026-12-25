import type { Preferences } from "./preferences";

type Patch = Partial<Preferences>;

// One writer per signed-in account. Collapse changes made during a request
// into the next PATCH, keeping the latest value for each field.
export function createPreferenceQueue(
  save: (patch: Patch) => Promise<Preferences>,
  publish: (saved: Preferences, pending: Patch) => void,
  report: (error: unknown) => void,
) {
  let saved: Preferences;
  let pending: Patch = {};
  let listeners: ((ok: boolean) => void)[] = [];
  let running = false;
  let closed = false;

  async function flush() {
    running = true;
    while (!closed && listeners.length) {
      const patch = pending;
      const batch = listeners;
      pending = {};
      listeners = [];
      let ok = false;
      try {
        saved = await save(patch);
        ok = true;
      } catch (error) {
        if (!closed) report(error);
      }
      // On failure restore the confirmed values underneath any newer edits.
      if (!closed && (!ok || !listeners.length)) publish(saved, pending);
      batch.forEach(resolve => resolve(ok && !closed));
    }
    running = false;
  }

  return {
    initialize(value: Preferences) { saved = value; },
    enqueue(patch: Patch) {
      if (closed) return Promise.resolve(false);
      Object.assign(pending, patch);
      const result = new Promise<boolean>(resolve => listeners.push(resolve));
      if (!running) void flush();
      return result;
    },
    close() {
      closed = true;
      listeners.forEach(resolve => resolve(false));
      listeners = [];
    },
  };
}
