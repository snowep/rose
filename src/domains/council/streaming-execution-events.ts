/**
 * In-memory event bus for streaming Claude Code execution chunks.
 *
 * Responsibilities:
 * - Publish chunk events as they arrive from the runtime adapter
 * - Buffer recent chunks per execution for SSE reconnection replay
 * - Track terminal execution state so late joiners get the final status
 * - Survive browser disconnect (server-side subscription ends, execution continues)
 *
 * This is a server-side singleton. All execution chunk streaming flows
 * through it regardless of how many browser clients are connected.
 */

export interface StreamChunkEvent {
  executionId: string;
  chunkIndex: number;
  chunk: string;
  isFinal: boolean;
  timestamp: number;
  status: "running" | "completed" | "failed" | "cancelled";
  errorType?: string;
  error?: string;
}

export type StreamEventHandler = (event: StreamChunkEvent) => void;

const MAX_BUFFER_PER_EXECUTION = 200;

// executionId -> ordered chunk events (recent window for reconnection replay)
const chunkBuffers = new Map<string, StreamChunkEvent[]>();

// executionId -> latest terminal state (completed/failed/cancelled) for late joiners
const terminalStates = new Map<string, StreamChunkEvent>();

// executionId -> set of active SSE subscriber handlers
const subscribers = new Map<string, Set<StreamEventHandler>>();

let globalChunkCounter = 0;

function nextChunkIndex(): number {
  return ++globalChunkCounter;
}

function bufferChunk(executionId: string, event: StreamChunkEvent): void {
  let buffer = chunkBuffers.get(executionId);
  if (!buffer) {
    buffer = [];
    chunkBuffers.set(executionId, buffer);
  }
  buffer.push(event);
  if (buffer.length > MAX_BUFFER_PER_EXECUTION) {
    buffer.shift();
  }
}

/**
 * Subscribe to chunk events for an execution. Returns an unsubscribe
 * function. The caller receives all events published after subscription,
 * plus any buffered chunks for reconnection replay (via `replayAfter`).
 */
export function subscribeToExecution(
  executionId: string,
  handler: StreamEventHandler,
  options: { replayAfterChunkIndex?: number } = {},
): () => void {
  let handlers = subscribers.get(executionId);
  if (!handlers) {
    handlers = new Set();
    subscribers.set(executionId, handlers);
  }
  handlers.add(handler);

  // Replay buffered chunks after the given index (for SSE reconnection)
  const { replayAfterChunkIndex } = options;
  if (replayAfterChunkIndex !== undefined) {
    const buffer = chunkBuffers.get(executionId);
    if (buffer) {
      const replay = buffer.filter((e) => e.chunkIndex > replayAfterChunkIndex);
      for (const event of replay) {
        handler(event);
      }
    }

    // Send the latest terminal state if one exists
    const terminal = terminalStates.get(executionId);
    if (terminal) {
      handler(terminal);
    }
  }

  return () => {
    handlers.delete(handler);
    if (handlers.size === 0) {
      subscribers.delete(executionId);
    }
  };
}

/**
 * Publish a chunk event to all subscribers of an execution.
 */
export function publishChunk(
  event: Omit<StreamChunkEvent, "chunkIndex" | "timestamp"> & {
    chunkIndex?: number;
    timestamp?: number;
  },
): void {
  const fullEvent: StreamChunkEvent = {
    ...event,
    chunkIndex: event.chunkIndex ?? nextChunkIndex(),
    timestamp: event.timestamp ?? Date.now(),
  };

  bufferChunk(fullEvent.executionId, fullEvent);

  if (fullEvent.isFinal) {
    terminalStates.set(fullEvent.executionId, fullEvent);
  }

  const handlers = subscribers.get(fullEvent.executionId);
  if (handlers) {
    for (const handler of handlers) {
      try {
        handler(fullEvent);
      } catch {
        // A subscriber throwing must not break other subscribers.
      }
    }
  }
}

/**
 * Get the terminal state for an execution, if one has been recorded.
 */
export function getTerminalState(executionId: string): StreamChunkEvent | undefined {
  return terminalStates.get(executionId);
}

/**
 * Get the last buffered chunk index for an execution (for SSE Last-Event-ID).
 */
export function getLastChunkIndex(executionId: string): number | undefined {
  const buffer = chunkBuffers.get(executionId);
  return buffer?.[buffer.length - 1]?.chunkIndex;
}

/**
 * Get the count of active subscribers for an execution (debug/monitoring).
 */
export function getSubscriberCount(executionId: string): number {
  return subscribers.get(executionId)?.size ?? 0;
}

/**
 * Check if an execution has a recorded terminal state.
 */
export function hasTerminalState(executionId: string): boolean {
  return terminalStates.has(executionId);
}

/**
 * Clear all state for an execution ONLY if:
 * - The execution has a terminal state recorded (completed/failed/cancelled)
 * - There are no active subscribers
 *
 * This prevents premature cleanup when other clients are still connected
 * or when the execution is still running.
 */
export function clearExecutionIfEmpty(executionId: string): void {
  const handlerCount = subscribers.get(executionId)?.size ?? 0;
  const hasTerminal = terminalStates.has(executionId);

  if (handlerCount === 0 && hasTerminal) {
    chunkBuffers.delete(executionId);
    terminalStates.delete(executionId);
    subscribers.delete(executionId);
  }
}

/**
 * Clear all state for an execution (cleanup after terminal state has been
 * delivered and no subscribers remain). Called from the SSE route when
 * the connection closes and no other clients are subscribed.
 */
export function clearExecution(executionId: string): void {
  chunkBuffers.delete(executionId);
  terminalStates.delete(executionId);
  subscribers.delete(executionId);
}
