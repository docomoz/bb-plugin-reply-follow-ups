// bb-plugin-reply-follow-ups — backend.
//
// When a thread goes idle, read the agent's final reply, pull "next prompt"
// suggestions out of it (see parse.ts) and keep them per thread. The frontend
// banner above the composer reads them over RPC and refetches on a realtime
// signal. Suggestions are cleared when the next turn starts.
import { defineRpcContract, type BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { extractSuggestions } from "./parse";
import { SUGGESTIONS_CHANGED } from "./shared";

const threadIdSchema = z.string().min(1).max(200);
const suggestionsSchema = z.object({
  threadId: z.string(),
  suggestions: z.array(z.string()),
  updatedAt: z.string().nullable(),
});
export type ThreadSuggestions = z.infer<typeof suggestionsSchema>;

export const rpcContract = defineRpcContract({
  suggestions_get: {
    input: z.object({ threadId: threadIdSchema }).strict(),
    output: suggestionsSchema,
  },
  suggestions_dismiss: {
    input: z.object({ threadId: threadIdSchema }).strict(),
    output: z.object({ ok: z.boolean() }),
  },
});


interface StoredSuggestions {
  suggestions: string[];
  updatedAt: string;
}

const FOLLOW_UPS_INSTRUCTIONS =
  "Reply Follow-ups shows suggested next prompts above the composer. At the end of each substantive reply, include 2–3 short suggested next prompts written in the user's language from the user's first-person point of view: inside `FollowUps([...])` when the reply already has a ```ui block, or as `<!-- next: ... -->` HTML comments at the very end of a plain-text reply. Skip suggestions on trivial acknowledgements or when waiting for a form or button choice.";

const keyFor = (id: string) => `thread:${id}`;

export default async function plugin(bb: BbPluginApi) {
  const kv = bb.storage.kv;

  bb.agents.contributeInstructions(() => FOLLOW_UPS_INSTRUCTIONS);

  async function read(id: string): Promise<ThreadSuggestions> {
    const stored = await kv.get<StoredSuggestions>(keyFor(id));
    return {
      threadId: id,
      suggestions: stored?.suggestions ?? [],
      updatedAt: stored?.updatedAt ?? null,
    };
  }

  async function write(id: string, suggestions: string[]): Promise<void> {
    if (suggestions.length === 0) {
      const existing = await kv.get<StoredSuggestions>(keyFor(id));
      if (existing === undefined || existing === null) return;
      await kv.delete(keyFor(id));
    } else {
      await kv.set(keyFor(id), { suggestions, updatedAt: new Date().toISOString() });
    }
    bb.realtime.publish(SUGGESTIONS_CHANGED, { threadId: id });
  }

  async function refreshFromOutput(id: string): Promise<string[]> {
    const { output } = await bb.sdk.threads.output({ threadId: id });
    const suggestions = extractSuggestions(output);
    await write(id, suggestions);
    return suggestions;
  }

  bb.events.on("thread.idle", async ({ thread, lastAssistantText }) => {
    await write(thread.id, extractSuggestions(lastAssistantText));
  });
  // A new turn makes the previous suggestions stale.
  bb.events.on("thread.active", async ({ thread }) => {
    await write(thread.id, []);
  });
  bb.events.on("thread.deleted", async ({ thread }) => {
    await kv.delete(keyFor(thread.id));
  });

  bb.rpc.register(rpcContract, {
    suggestions_get: ({ threadId }) => read(threadId),
    suggestions_dismiss: async ({ threadId }) => {
      await write(threadId, []);
      return { ok: true };
    },
  });

  const usage = [
    "Usage:",
    "  bb reply-follow-ups show [thread-id] [--json]     Show the stored suggestions",
    "  bb reply-follow-ups refresh [thread-id] [--json]  Re-read the thread's last reply",
    "  bb reply-follow-ups clear [thread-id]             Remove the suggestions",
    "thread-id defaults to the current thread.",
  ].join("\n");

  bb.cli.register({
    name: "reply-follow-ups",
    summary: "Inspect the reply-follow-ups suggestions shown above the composer",
    commands: [
      { name: "show", summary: "Show the stored suggestions", usage: "bb reply-follow-ups show [thread-id] [--json]" },
      { name: "refresh", summary: "Re-read the thread's last reply", usage: "bb reply-follow-ups refresh [thread-id] [--json]" },
      { name: "clear", summary: "Remove the suggestions", usage: "bb reply-follow-ups clear [thread-id]" },
    ],
    async run(argv, ctx) {
      const json = argv.includes("--json");
      const [command, explicitId] = argv.filter((arg) => arg !== "--json");
      if (command === undefined || command === "help" || command === "--help") {
        return { exitCode: 0, stdout: usage };
      }
      const id = explicitId ?? ctx.threadId;
      if (!id) return { exitCode: 1, stderr: `No thread id.\n${usage}` };
      const parsedId = threadIdSchema.safeParse(id);
      if (!parsedId.success) return { exitCode: 1, stderr: "Invalid thread id." };
      const format = (suggestions: string[]) =>
        json
          ? JSON.stringify({ threadId: id, suggestions })
          : suggestions.length === 0
            ? "No suggestions."
            : suggestions.map((s, i) => `${i + 1}. ${s}`).join("\n");
      switch (command) {
        case "show":
          return { exitCode: 0, stdout: format((await read(id)).suggestions) };
        case "refresh":
          return { exitCode: 0, stdout: format(await refreshFromOutput(id)) };
        case "clear":
          await write(id, []);
          return { exitCode: 0, stdout: json ? JSON.stringify({ ok: true }) : "Cleared." };
      }
      return { exitCode: 1, stderr: usage };
    },
  });

  bb.log.info("reply-follow-ups loaded");
}
