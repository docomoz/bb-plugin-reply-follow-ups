// bb-plugin-reply-follow-ups — frontend.
//
// A banner above each thread composer shows the agent's suggested next prompts
// (pulled by server.ts from the last reply). Clicking one puts it in the
// composer; the shortcut does the same with the first suggestion and, pressed
// again, cycles through the rest. Nothing is sent until you press Enter.
import { useCallback, useEffect, useState } from "react";
import {
  definePluginApp,
  experimental_Icon as Icon,
  useComposer,
  useRealtime,
  useRealtimeConnectionState,
  useRpc,
  type PluginComposerApi,
} from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "./server";
import { SUGGESTIONS_CHANGED } from "./shared";
import { hideInlineFollowUps } from "./inline-follow-ups";
import { isSuggestionSelected, toggleSuggestionInDraft } from "./draft";

/** Latest suggestions per thread, filled by mounted banners; read by the shortcut. */
const cache = new Map<string, string[]>();

function threadIdOf(composer: PluginComposerApi): string | null {
  return composer.scope.kind === "thread" ? composer.scope.threadId : null;
}

/** Click a suggestion: toggle it in the draft, appending multiple picks separated by "\n\n". */
function applySuggestionClick(composer: PluginComposerApi, text: string) {
  composer.replace((current) => {
    const next = toggleSuggestionInDraft(current.text, current.mentions, text);
    return { text: next.text, mentions: next.mentions };
  });
  composer.focus();
}

/** Keyboard shortcut: cycle when draft is empty or holds one suggestion; otherwise append with "\n\n". */
function applySuggestionShortcut(composer: PluginComposerApi, suggestions: readonly string[]) {
  if (suggestions.length === 0) return;
  const current = composer.text.trim();
  const singleIndex = suggestions.indexOf(current);
  if (current === "" || singleIndex !== -1) {
    const next = suggestions[(singleIndex + 1) % suggestions.length]!;
    composer.replace({ text: next, mentions: [] });
  } else {
    const unpicked = suggestions.find((s) => !isSuggestionSelected(composer.text, s));
    if (unpicked) {
      applySuggestionClick(composer, unpicked);
      return;
    }
  }
  composer.focus();
}

function SuggestionsBanner() {
  const composer = useComposer();
  const threadId = threadIdOf(composer);
  const rpc = useRpc<typeof rpcContract>();
  const connection = useRealtimeConnectionState();
  const [suggestions, setSuggestions] = useState<string[]>([]);

  const refetch = useCallback(() => {
    if (threadId === null) return;
    rpc.call("suggestions_get", { threadId }).then(
      (result) => {
        cache.set(threadId, result.suggestions);
        setSuggestions(result.suggestions);
      },
      () => {
        /* keep what we have; the next signal retries */
      },
    );
  }, [rpc, threadId]);

  useEffect(() => {
    setSuggestions(threadId === null ? [] : (cache.get(threadId) ?? []));
    refetch();
  }, [refetch, threadId]);

  // Signals are not replayed: reconcile after a reconnect.
  useEffect(() => {
    if (connection === "connected") refetch();
  }, [connection, refetch]);

  useRealtime(SUGGESTIONS_CHANGED, (payload) => {
    const changed = (payload as { threadId?: unknown } | null)?.threadId;
    if (changed === threadId) refetch();
  });

  const dismiss = useCallback(() => {
    if (threadId === null) return;
    cache.delete(threadId);
    setSuggestions([]);
    void rpc.call("suggestions_dismiss", { threadId }).catch(() => undefined);
  }, [rpc, threadId]);

  if (threadId === null || suggestions.length === 0 || composer.isRunning) return null;

  const draftText = composer.text;
  const shortcutLabel = /Mac|iPhone|iPad|iPod/u.test(navigator.platform)
    ? "⌥ Option + Return"
    : "Alt + Enter";
  return (
    <div
      className="flex items-start gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-sm"
      aria-label="Suggested next prompts"
    >
      <Icon name="Sparkles" className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        {suggestions.map((suggestion, index) => {
          const selected = isSuggestionSelected(draftText, suggestion);
          return (
            <button
              key={suggestion}
              type="button"
              aria-pressed={selected}
              title={index === 0 ? `${suggestion}\n(${shortcutLabel})` : suggestion}
              onClick={() => applySuggestionClick(composer, suggestion)}
              className={`max-w-full cursor-pointer truncate rounded-md border px-2 py-0.5 text-left text-xs transition-colors hover:bg-state-hover hover:text-foreground ${
                selected ? "border-primary text-foreground" : "border-border text-muted-foreground"
              }`}
            >
              {suggestion}
            </button>
          );
        })}
      </div>
      <span className="mt-0.5 hidden shrink-0 whitespace-nowrap text-[11px] text-muted-foreground sm:inline">
        {shortcutLabel}
      </span>
      <button
        type="button"
        aria-label="Hide suggestions"
        onClick={dismiss}
        className="shrink-0 cursor-pointer rounded p-0.5 text-muted-foreground hover:bg-state-hover hover:text-foreground"
      >
        <Icon name="X" className="size-3.5" />
      </button>
    </div>
  );
}

export default definePluginApp((app) => {
  app.contentScripts.register({ id: "hide-inline-follow-ups", mount: hideInlineFollowUps });

  app.composer.customize({
    id: "reply-follow-ups",
    scopes: ["thread"],
    banners: [{ id: "suggestions", chrome: "bare", component: SuggestionsBanner }],
  });

  app.composer.experimental_registerCommand({
    id: "accept-suggestion",
    title: "Next prompt: insert suggestion (again: next one)",
    defaultShortcut: { key: "Enter", alt: true },
    run({ composer }) {
      const threadId = threadIdOf(composer);
      const suggestions = threadId === null ? [] : (cache.get(threadId) ?? []);
      applySuggestionShortcut(composer, suggestions);
    },
  });
});
