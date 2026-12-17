import { orchestrationEngine } from "@/domains/council/orchestration";
import { StreamChunkEvent } from "@/domains/council/streaming-execution-events";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ conversationId: string; executionId: string }> },
): Promise<Response> {
  await requirePrincipal(request);

  const { conversationId, executionId } = await params;

  // Verify the execution belongs to the conversation before streaming.
  const record = await orchestrationEngine.getExecutionById(executionId);
  if (!record) {
    return new Response(JSON.stringify({ error: "Execution not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (record.conversationId !== conversationId) {
    return new Response(JSON.stringify({ error: "Execution not found in this conversation" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Check for a terminal state already recorded (late subscriber / restart recovery).
  const terminal = orchestrationEngine.getExecutionTerminalState(executionId);

  // Read Last-Event-ID header for reconnection replay.
  // If absent, this is a new subscriber - we should replay from the beginning.
  const lastEventId = request.headers.get("Last-Event-ID");
  const resumeFromChunkIndex = lastEventId ? parseInt(lastEventId, 10) : -1;

  const stream = new TransformStream<string>();
  const writer = stream.writable.getWriter();

  const send = (event: StreamChunkEvent) => {
    // Include SSE id field for Last-Event-ID support.
    const payload = `id: ${event.chunkIndex}\ndata: ${JSON.stringify(event)}\n\n`;
    return writer.write(payload);
  };

  let closed = false;
  let lastSentChunkIndex = resumeFromChunkIndex;

  const unsubscribe = orchestrationEngine.subscribeToExecutionStream(
    executionId,
    (event) => {
      if (closed) return;
      // Only send chunks newer than the last replayed index.
      if (event.chunkIndex <= lastSentChunkIndex && !event.isFinal) return;
      lastSentChunkIndex = event.chunkIndex;
      void send(event);
    },
    { replayAfterChunkIndex: resumeFromChunkIndex },
  );

  // If a terminal state already exists and we haven't sent it yet, send it immediately.
  if (terminal && terminal.chunkIndex > lastSentChunkIndex) {
    lastSentChunkIndex = terminal.chunkIndex;
    void send(terminal);
  }

  const abortController = new AbortController();
  request.signal.addEventListener(
    "abort",
    () => {
      closed = true;
      unsubscribe();
      // Only clear stream state if execution is terminal and no other subscribers remain.
      // The event bus handles this cleanup internally via clearExecutionIfEmpty.
      orchestrationEngine.clearExecutionStreamIfEmpty(executionId);
      void writer.close();
      abortController.abort();
    },
    { once: true },
  );

  const readable = stream.readable.pipeThrough(
    new TextEncoderStream(),
  ) as unknown as ReadableStream<string>;

  return new Response(readable, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
