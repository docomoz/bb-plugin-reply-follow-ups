// Values shared by server.ts and app.tsx. Keep this file free of server-only imports.

/** Realtime channel the banner listens on; payload `{ threadId }`. */
export const SUGGESTIONS_CHANGED = "suggestions-changed";
