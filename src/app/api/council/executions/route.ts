import { orchestrationEngine } from "@/domains/council/orchestration";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const CreateExecutionSchema = z.object({
  conversationId: z.string().min(1),
  memberId: z.string().min(1),
  triggeringMessageId: z.string().min(1),
  inputContext: z.record(z.string(), z.unknown()).optional(),
  timeoutMs: z.number().int().positive().max(600_000).optional(),
});

const CancelExecutionSchema = z.object({
  executionId: z.string().min(1),
  status: z.literal("cancelled"),
});

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversationId");

  if (!conversationId) {
    return errorResponse("conversationId is required", 400);
  }

  await requirePrincipal(request);

  try {
    const conversation = await orchestrationEngine.getConversationById(conversationId);
    if (!conversation) {
      return errorResponse("Conversation not found", 404);
    }

    const executions = await orchestrationEngine.getExecutionHistory(conversationId);
    return NextResponse.json({ executions });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return errorResponse(message, 500);
  }
}

export async function POST(request: NextRequest) {
  let body: z.infer<typeof CreateExecutionSchema>;
  try {
    body = CreateExecutionSchema.parse(await request.json());
  } catch {
    return errorResponse("Invalid request body", 400);
  }

  const { conversationId, memberId, triggeringMessageId, inputContext, timeoutMs } = body;

  // Derive the requester server-side.
  const requester = await requirePrincipal(request);

  try {
    // 1. Conversation exists and is active.
    const conversation = await orchestrationEngine.getConversationById(conversationId);
    if (!conversation) {
      return errorResponse("Conversation not found", 404);
    }
    if (conversation.status !== "active") {
      return errorResponse("Conversation is not active", 409);
    }

    // 2. Requester is authorized to dispatch.
    await orchestrationEngine.assertSenderIsParticipant(
      conversationId,
      requester.id,
      requester.type,
    );

    // 3. Message belongs to that conversation.
    const messages = await orchestrationEngine.getConversationMessages(conversationId);
    const messageExists = messages.some((m) => m.id === triggeringMessageId);
    if (!messageExists) {
      return errorResponse("Triggering message is not in this conversation", 400);
    }

    // 4. Member exists and is occupied.
    const member = await orchestrationEngine.getMemberByAgentId(memberId);
    if (!member) {
      return errorResponse("Member not found", 404);
    }

    // 5. Member is a valid participant.
    const participants = await orchestrationEngine.getConversationParticipants(conversationId);
    const targetIsParticipant = participants.some(
      (p) => p.actorType === "council_member" && p.actorId === memberId,
    );
    if (!targetIsParticipant) {
      return errorResponse("Member is not a participant in this conversation", 403);
    }

    // 6. No duplicate active execution for the same member/message pair.
    const existingExecutions = await orchestrationEngine.getExecutionHistory(conversationId);
    const duplicateActive = existingExecutions.some(
      (e) =>
        e.memberId === memberId &&
        e.triggeringMessageId === triggeringMessageId &&
        (e.status === "queued" || e.status === "running"),
    );
    if (duplicateActive) {
      return errorResponse("An execution is already active for this member and message", 409);
    }

    const execution = await orchestrationEngine.startExecutionFromMessage({
      conversationId,
      memberId,
      triggeringMessageId,
      inputContext,
      timeoutMs,
    });

    return NextResponse.json({ execution }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (
      message.includes("not found") ||
      message.includes("not active") ||
      message.includes("not a participant")
    ) {
      return errorResponse(message, 400);
    }
    return errorResponse("Failed to start execution", 500);
  }
}

export async function PUT(request: NextRequest) {
  let body: z.infer<typeof CancelExecutionSchema>;
  try {
    body = CancelExecutionSchema.parse(await request.json());
  } catch {
    return errorResponse("Invalid request body", 400);
  }

  const { executionId } = body;

  // Authenticate and verify access to the execution's conversation.
  const principal = await requirePrincipal(request);

  try {
    // Verify the execution exists before cancelling.
    const execution = await orchestrationEngine.getExecutionById(executionId);
    if (!execution) {
      return errorResponse("Execution not found", 404);
    }

    // Only cancel queued or running executions.
    if (execution.status !== "queued" && execution.status !== "running") {
      return errorResponse("Cannot cancel a terminal execution", 409);
    }

    await orchestrationEngine.cancelExecution(executionId, {
      callerId: principal.id,
      callerType: principal.type,
    });
    return NextResponse.json({ status: "cancelled" });
  } catch {
    return errorResponse("Failed to cancel execution", 500);
  }
}
