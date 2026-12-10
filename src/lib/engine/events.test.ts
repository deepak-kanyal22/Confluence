import { describe, expect, it, vi } from "vitest";
import { RunEventBus } from "@/lib/engine/events";
import type { EngineEvent, NodeStarted } from "@/lib/engine/types";

function started(runId: string, nodeId: string): NodeStarted {
  return {
    type: "node:start",
    runId,
    nodeId,
    nodeType: "template",
    nodeLabel: "Template",
    inputs: {},
    startedAt: new Date().toISOString(),
  };
}

describe("RunEventBus", () => {
  it("buffers events per run and returns a copy", () => {
    const bus = new RunEventBus();
    const event = started("run-1", "a");
    bus.publish(event);
    bus.publish(started("run-2", "b"));

    const history = bus.history("run-1");
    expect(history).toEqual([event]);
    history.pop();
    expect(bus.history("run-1")).toHaveLength(1);
    expect(bus.history("missing")).toEqual([]);
  });

  it("fans out to subscribers and stops after unsubscribe", () => {
    const bus = new RunEventBus();
    const first = vi.fn();
    const second = vi.fn();
    const offFirst = bus.subscribe("run-1", first);
    bus.subscribe("run-1", second);

    bus.publish(started("run-1", "a"));
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    offFirst();
    bus.publish(started("run-1", "b"));
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
  });

  it("isolates a subscriber that throws", () => {
    const bus = new RunEventBus();
    const healthy = vi.fn();
    bus.subscribe("run-1", () => {
      throw new Error("boom");
    });
    bus.subscribe("run-1", healthy);

    expect(() => bus.publish(started("run-1", "a"))).not.toThrow();
    expect(healthy).toHaveBeenCalledTimes(1);
  });

  it("clears history and unsubscribes everyone for a run", () => {
    const bus = new RunEventBus();
    const listener = vi.fn();
    bus.subscribe("run-1", listener);
    bus.publish(started("run-1", "a"));

    bus.clear("run-1");
    expect(bus.history("run-1")).toEqual([]);
    bus.publish(started("run-1", "b"));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(bus.history("run-1")).toHaveLength(1);
  });

  it("drops expired buffers during a sweep", () => {
    const bus = new RunEventBus();
    bus.publish(started("run-1", "a"));
    bus.sweep(Date.now() + 11 * 60 * 1000);
    expect(bus.history("run-1")).toEqual([]);
  });

  it("caps the buffer at 400 events", () => {
    const bus = new RunEventBus();
    for (let index = 0; index < 405; index += 1) {
      bus.publish(started("run-1", `node-${index}`));
    }
    const history = bus.history("run-1");
    expect(history).toHaveLength(400);
    expect((history[0] as EngineEvent & { nodeId: string }).nodeId).toBe(
      "node-5",
    );
  });
});
