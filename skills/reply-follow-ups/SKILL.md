---
name: reply-follow-ups
description: How the Reply Follow-ups plugin shows suggested next prompts above the composer, and how to inspect or reset them with `bb reply-follow-ups`. Use when the user asks why suggestions do or do not appear, or wants them refreshed or cleared.
---

# Reply Follow-ups

After every turn the plugin reads the agent's final reply and shows suggested
next prompts in a banner above that thread's composer. Click one or more
suggestions to add them to the composer separated by a blank line (`\n\n`) —
clicking an already selected suggestion removes it. Press Option+Return on Mac
(Alt+Enter elsewhere) to insert and cycle through suggestions. Send the draft
with Return or Enter. The banner disappears when the next turn starts or when
the user hides it.

The plugin automatically contributes agent instructions via
`bb.agents.contributeInstructions`, so suggestions work out of the box without
editing `AGENTS.md`.

While Reply Follow-ups is enabled, GenUI follow-up buttons in replies are hidden.
Disable Reply Follow-ups to restore them in the reply.

## Where suggestions come from

1. The last `FollowUps([...])` call in the reply (genui ```ui block). Only its
   top-level string literals are used.
2. Otherwise, each `<!-- next: ... -->` HTML comment in the reply.

Up to 5 suggestions are kept. To make suggestions appear, end the reply with a
FollowUps block of short prompts written from the user's point of view.

## Commands

| Command | Effect |
| --- | --- |
| `bb reply-follow-ups show [thread-id] [--json]` | Show the stored suggestions. |
| `bb reply-follow-ups refresh [thread-id] [--json]` | Re-read the thread's last reply and update the banner. |
| `bb reply-follow-ups clear [thread-id]` | Hide the banner for that thread. |

`thread-id` defaults to the current thread. The shortcut can be rebound with
`bb settings keyboard set plugin:reply-follow-ups/accept-suggestion <shortcut>`.
