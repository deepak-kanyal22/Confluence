import type { EngineEvent } from "@/lib/engine/types";

const MAX_BUFFERED_EVENTS = 400;
const RETENTION_MS = 10 * 60 * 1000;

type Entry = { events: EngineEvent[]; expiresAt: number };

/**
 * Per-run event fan-out for Server-Sent Events. Buffers a short history so a
 * client that connects a moment late still receives every node transition.
 * Held on globalThis to survive module reloads during development.
 */
export class RunEventBus {
  private entries = new Map<string, Entry>();
  private listeners = new Map<string, Set<(event: EngineEvent) => void>>();

  publish(event: EngineEvent): void {
    const entry = this.entries.get(event.runId) ?? {
      events: [],
      expiresAt: 0,
    };
    entry.events.push(event);
    if (entry.events.length > MAX_BUFFERED_EVENTS) entry.events.shift();
    entry.expiresAt = Date.now() + RETENTION_MS;
    this.entries.set(event.runId, entry);

    for (const listener of this.listeners.get(event.runId) ?? []) {
      try {
        listener(event);
      } catch {
        // A broken subscriber must never break execution.
      }
    }
  }

  history(runId: string): EngineEvent[] {
    const entry = this.entries.get(runId);
    if (!entry) return [];
    if (entry.expiresAt && entry.expiresAt < Date.now()) {
      this.entries.delete(runId);
      return [];
    }
    return [...entry.events];
  }

  subscribe(runId: string, listener: (event: EngineEvent) => void): () => void {
    const set = this.listeners.get(runId) ?? new Set();
    set.add(listener);
    this.listeners.set(runId, set);
    return () => {
      set.delete(listener);
      if (!set.size) this.listeners.delete(runId);
    };
  }

  clear(runId: string): void {
    this.entries.delete(runId);
    this.listeners.delete(runId);
  }

  /** Drop expired buffers; called opportunistically when a run completes. */
  sweep(now = Date.now()): void {
    for (const [runId, entry] of this.entries) {
      if (entry.expiresAt && entry.expiresAt < now) this.entries.delete(runId);
    }
  }
}

const globalForEvents = globalThis as unknown as {
  __confluenceRunEvents?: RunEventBus;
};

export const runEvents =
  globalForEvents.__confluenceRunEvents ?? new RunEventBus();
globalForEvents.__confluenceRunEvents = runEvents;
