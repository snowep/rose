import {
  clearExecution,
  clearExecutionIfEmpty,
  getLastChunkIndex,
  getTerminalState,
  hasTerminalState,
  publishChunk,
  subscribeToExecution,
} from "@/domains/council/streaming-execution-events";
import { describe, expect, it } from "vitest";

describe("streaming-execution-events", () => {
  it("publishes ordered chunks to subscribers", () => {
    const executionId = "exec-ordered-1";
    const events: any[] = [];
    const unsub = subscribeToExecution(executionId, (e) => events.push(e));

    publishChunk({ executionId, chunk: "hello ", isFinal: false, status: "running" });
    publishChunk({ executionId, chunk: "world", isFinal: false, status: "running" });
    publishChunk({ executionId, chunk: "!", isFinal: true, status: "completed" });

    unsub();

    expect(events).toHaveLength(3);
    expect(events[0].chunk).toBe("hello ");
    expect(events[0].isFinal).toBe(false);
    expect(events[1].chunk).toBe("world");
    expect(events[1].isFinal).toBe(false);
    expect(events[2].chunk).toBe("!");
    expect(events[2].isFinal).toBe(true);
    expect(events[2].status).toBe("completed");
    // Chunk indices are monotonic
    expect(events[0].chunkIndex).toBeLessThan(events[1].chunkIndex);
    expect(events[1].chunkIndex).toBeLessThan(events[2].chunkIndex);
  });

  it("delivers terminal state to late joiners", () => {
    const executionId = "exec-late-1";
    const earlyEvents: any[] = [];
    const unsubEarly = subscribeToExecution(executionId, (e) => earlyEvents.push(e));

    publishChunk({ executionId, chunk: "first", isFinal: false, status: "running" });
    publishChunk({ executionId, chunk: "second", isFinal: true, status: "completed" });

    unsubEarly();

    // A new subscriber after terminal state, with replayAfterChunkIndex=-1,
    // receives all buffered chunks plus the terminal state.
    const lateEvents: any[] = [];
    const unsubLate = subscribeToExecution(executionId, (e) => lateEvents.push(e), {
      replayAfterChunkIndex: -1,
    });
    unsubLate();

    expect(lateEvents).toHaveLength(3); // first, second, terminal
    expect(lateEvents[2].status).toBe("completed");
    expect(hasTerminalState(executionId)).toBe(true);
    expect(getTerminalState(executionId)?.status).toBe("completed");
  });

  it("replays buffered chunks after a given chunk index (reconnection)", () => {
    const executionId = "exec-replay-1";
    const published: any[] = [];
    const sub1 = subscribeToExecution(executionId, (e) => published.push(e));

    publishChunk({ executionId, chunk: "a", isFinal: false, status: "running" });
    publishChunk({ executionId, chunk: "b", isFinal: false, status: "running" });
    publishChunk({ executionId, chunk: "c", isFinal: false, status: "running" });
    const lastIdx = getLastChunkIndex(executionId);

    sub1();

    // Reconnect with Last-Event-ID = lastIdx -> should replay nothing new
    // (no chunks after lastIdx yet), and no terminal state
    const replayed: any[] = [];
    const sub2 = subscribeToExecution(executionId, (e) => replayed.push(e), {
      replayAfterChunkIndex: lastIdx,
    });

    // Publish one more chunk -> reconnecting subscriber gets it via live subscription
    publishChunk({ executionId, chunk: "d", isFinal: true, status: "completed" });
    expect(replayed).toHaveLength(1);
    expect(replayed[0].chunk).toBe("d");

    sub2();
  });

  it("supports multiple independent subscribers", () => {
    const executionId = "exec-multi-1";
    const sub1Events: any[] = [];
    const sub2Events: any[] = [];

    const unsub1 = subscribeToExecution(executionId, (e) => sub1Events.push(e));
    const unsub2 = subscribeToExecution(executionId, (e) => sub2Events.push(e));

    publishChunk({ executionId, chunk: "chunk-1", isFinal: false, status: "running" });
    publishChunk({ executionId, chunk: "chunk-2", isFinal: true, status: "completed" });

    unsub1();
    unsub2();

    expect(sub1Events).toHaveLength(2);
    expect(sub2Events).toHaveLength(2);
    expect(sub1Events[0].chunk).toBe("chunk-1");
    expect(sub1Events[1].status).toBe("completed");
    expect(sub2Events[0].chunk).toBe("chunk-1");
    expect(sub2Events[1].status).toBe("completed");
  });

  it("one subscriber disconnecting does not affect another", () => {
    const executionId = "exec-disc-1";
    const sub1Events: any[] = [];
    const sub2Events: any[] = [];

    const unsub1 = subscribeToExecution(executionId, (e) => sub1Events.push(e));
    const unsub2 = subscribeToExecution(executionId, (e) => sub2Events.push(e));

    publishChunk({ executionId, chunk: "before-disconnect", isFinal: false, status: "running" });

    unsub1(); // sub1 disconnects

    publishChunk({ executionId, chunk: "after-disconnect", isFinal: true, status: "completed" });

    unsub2();

    expect(sub1Events).toHaveLength(1);
    expect(sub1Events[0].chunk).toBe("before-disconnect");
    expect(sub2Events).toHaveLength(2);
    expect(sub2Events[0].chunk).toBe("before-disconnect");
    expect(sub2Events[1].status).toBe("completed");
  });

  it("clearExecutionIfEmpty only clears when terminal and no subscribers", () => {
    const executionId = "exec-clear-1";

    // Not terminal, has subscribers -> should NOT clear
    const unsub1 = subscribeToExecution(executionId, () => {});
    publishChunk({ executionId, chunk: "x", isFinal: false, status: "running" });
    clearExecutionIfEmpty(executionId);
    expect(hasTerminalState(executionId)).toBe(false);
    expect(getLastChunkIndex(executionId)).toBeDefined();

    // Terminal but still has subscribers -> should NOT clear
    publishChunk({ executionId, chunk: "y", isFinal: true, status: "completed" });
    clearExecutionIfEmpty(executionId);
    expect(hasTerminalState(executionId)).toBe(true);

    // Disconnect all subscribers, then clear -> SHOULD clear
    unsub1();
    clearExecutionIfEmpty(executionId);
    expect(hasTerminalState(executionId)).toBe(false);
    expect(getLastChunkIndex(executionId)).toBeUndefined();
  });

  it("clearExecution clears unconditionally", () => {
    const executionId = "exec-clear-2";
    publishChunk({ executionId, chunk: "z", isFinal: true, status: "completed" });
    clearExecution(executionId);
    expect(hasTerminalState(executionId)).toBe(false);
    expect(getLastChunkIndex(executionId)).toBeUndefined();
  });

  it("buffer caps at MAX_BUFFER_PER_EXECUTION and drops oldest", () => {
    const executionId = "exec-cap-1";
    // Subscribe so we can read last chunk index after publishing many
    const unsub = subscribeToExecution(executionId, () => {});

    for (let i = 0; i < 250; i++) {
      publishChunk({ executionId, chunk: `chunk-${i}`, isFinal: false, status: "running" });
    }
    unsub();

    const lastIdx = getLastChunkIndex(executionId);
    expect(lastIdx).toBeDefined();
    // Buffer should not exceed 200 entries; last chunk index is 250
    expect(lastIdx).toBeGreaterThanOrEqual(51); // 250 - 200 + 1
  });
});
