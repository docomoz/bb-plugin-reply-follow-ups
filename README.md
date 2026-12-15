# bb-plugin-reply-follow-ups

Shows the agent's suggested next prompts in a banner above the thread composer,
like the follow-up suggestions in ChatGPT and Claude.

![Reply Follow-ups showing suggestions above the composer](screenshots/composer.png)

- Works out of the box: the plugin automatically contributes agent instructions (`bb.agents.contributeInstructions`) so agents include 2–3 short follow-ups without manual `AGENTS.md` edits.
- Source: the last `FollowUps([...])` in the agent's reply, or `<!-- next: ... -->` comments.
- While Reply Follow-ups is enabled, GenUI follow-up buttons in replies are hidden. Disabling Reply Follow-ups restores them.
- Click one or more suggestions to combine them in the composer separated by a blank line (`\n\n`); clicking an already added suggestion removes it cleanly.
- Press **Option+Return** on Mac (**Alt+Enter** elsewhere) to insert and cycle through suggestions.
- The banner clears when the next turn starts; the × hides it.
- `bb reply-follow-ups show|refresh|clear [thread-id]` for debugging.

Rebind the shortcut: `bb settings keyboard set plugin:reply-follow-ups/accept-suggestion Mod+Shift+Y`.

## Install

Requires BB 0.50 or later with Plugin SDK 0.6.157 or later. Install Reply Follow-ups
from BB Community or from its Git release:

```sh
bb plugin install 'git:https://github.com/docomoz/bb-plugin-reply-follow-ups.git@^0.1.0'
```

## Develop

```sh
npm ci
npx tsc --noEmit
bb plugin build
```
