// Reads a saved `claude -p` stream-json transcript as events, so a rule can check what the run
// did (which tools it called, what came back, which hooks fired) instead of searching its text.

type Part = {
  type?: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
  tool_use_id?: string;
  is_error?: boolean;
  content?: unknown;
};

// biome-ignore-start lint/style/useNamingConvention: Claude Code's stream-json keys.
export type Event = {
  type?: string;
  subtype?: string;
  message?: { id?: string; content?: Part[] | string };
  tool_use_result?: { agentId?: string; status?: string };
  hook_event?: string;
  exit_code?: number;
  tool_use_id?: string;
  parent_tool_use_id?: string | null;
  status?: string;
  summary?: string;
};
// biome-ignore-end lint/style/useNamingConvention: the stream-json keys end here.

export type ToolCall = {
  id: string;
  name: string;
  messageId: string;
  input: Record<string, unknown>;
  // The Agent call this one ran inside, or "" for the main session.
  parentId: string;
};
export type ToolResult = { id: string; isError: boolean; text: string; agentId?: string };

export function events(stream: string): Event[] {
  return stream
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as Event];
      } catch {
        return [];
      }
    });
}

const partsOf = (event: Event): Part[] =>
  Array.isArray(event.message?.content) ? event.message.content : [];

const textOf = (content: unknown) =>
  typeof content === "string" ? content : JSON.stringify(content ?? "");

export function toolCalls(list: Event[]): ToolCall[] {
  return list
    .filter((event) => event.type === "assistant")
    .flatMap((event) =>
      partsOf(event)
        .filter((part) => part.type === "tool_use" && part.id && part.name)
        .map((part) => ({
          id: part.id ?? "",
          name: part.name ?? "",
          messageId: event.message?.id ?? "",
          input: part.input ?? {},
          parentId: event.parent_tool_use_id ?? "",
        })),
    );
}

export function toolResults(list: Event[]): Map<string, ToolResult> {
  const found = new Map<string, ToolResult>();
  for (const event of list.filter((item) => item.type === "user")) {
    for (const part of partsOf(event).filter((item) => item.type === "tool_result")) {
      const id = part.tool_use_id ?? "";
      const agentId = event.tool_use_result?.agentId;
      found.set(id, { id, isError: part.is_error === true, text: textOf(part.content), agentId });
    }
  }
  return found;
}

// The summary a background task reported when it ended, by the tool call that started it.
export function taskEnds(list: Event[]): Map<string, { status: string; summary: string }> {
  const found = new Map<string, { status: string; summary: string }>();
  for (const event of list) {
    if (event.type !== "system" || event.subtype !== "task_notification") continue;
    found.set(event.tool_use_id ?? "", {
      status: event.status ?? "",
      summary: event.summary ?? "",
    });
  }
  return found;
}

// Exit codes of one hook event, in the order the hooks finished.
export function hookExits(list: Event[], hook: string): number[] {
  return list
    .filter(
      (event) =>
        event.type === "system" && event.subtype === "hook_response" && event.hook_event === hook,
    )
    .map((event) => event.exit_code ?? -1);
}
