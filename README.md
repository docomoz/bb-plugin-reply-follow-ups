# bb-plugin-reply-follow-ups

Shows the agent's suggested next prompts in a banner above the thread composer,
like the follow-up suggestions in ChatGPT and Claude.

![Reply Follow-ups showing suggestions above the composer](screenshots/composer.png)

- Source: the last `FollowUps([...])` in the agent's reply, or `<!-- next: ... -->` comments.
- While Reply Follow-ups is enabled, GenUI follow-up buttons in replies are hidden. Disabling Reply Follow-ups restores them.
- Click a suggestion, or press **Option+Return** on Mac (**Alt+Enter** elsewhere), to put it in the composer. Press the shortcut again to cycle.
  An empty draft, or one that is itself a suggestion, is replaced; otherwise it is appended.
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
