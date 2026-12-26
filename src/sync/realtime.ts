import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from './client';

/**
 * Shared realtime entry point. Document sync uses this today;
 * band sync can join the same channel layer later without a rebuild.
 */
export function getRealtimeClient(): SupabaseClient | null {
  return getSupabaseClient();
}

export function subscribeUserChannel(
  userId: string,
  onChange: (sourceDeviceId?: string | null) => void
): RealtimeChannel | null {
  const supabase = getRealtimeClient();
  if (!supabase) return null;
  return supabase
    .channel(`sonic-user-${userId}-${Date.now()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'projects', filter: `user_id=eq.${userId}` },
      payload => {
        const rec = (payload.new || payload.old) as { device_id?: string | null } | null;
        onChange(rec?.device_id ?? null);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'settings', filter: `user_id=eq.${userId}` },
      () => onChange(null)
    )
    .subscribe();
}

export function unsubscribeChannel(channel: RealtimeChannel | null): void {
  const supabase = getRealtimeClient();
  if (supabase && channel) {
    void supabase.removeChannel(channel);
  }
}
