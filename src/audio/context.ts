let sharedCtx: AudioContext | null = null;
let visibilityBound = false;

function resumeIfNeeded(ctx: AudioContext): void {
  const state = ctx.state as string;
  if (state === 'suspended' || state === 'interrupted') {
    ctx.resume().catch(() => {});
  }
}

export function getAudioContext(): AudioContext {
  if (!sharedCtx || sharedCtx.state === 'closed') {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedCtx = new AudioCtx();
    if (!visibilityBound && typeof document !== 'undefined') {
      visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && sharedCtx && sharedCtx.state !== 'closed') {
          resumeIfNeeded(sharedCtx);
        }
      });
    }
  }
  resumeIfNeeded(sharedCtx);
  return sharedCtx;
}
