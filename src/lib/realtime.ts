// Use a fresh channel name for every mounted subscription.
// Supabase may still be removing a previous channel when React remounts an effect.
export function createRealtimeChannelName(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
