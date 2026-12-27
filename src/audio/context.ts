let sharedCtx: AudioContext | null = null;
let visibilityBound = false;
let unlockBound = false;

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
    if (!unlockBound && typeof window !== 'undefined') {
      unlockBound = true;
      const unlock = () => {
        if (!sharedCtx || sharedCtx.state === 'closed') return;
        resumeIfNeeded(sharedCtx);
        if (sharedCtx.state === 'running') {
          window.removeEventListener('pointerdown', unlock, true);
          window.removeEventListener('keydown', unlock, true);
          unlockBound = false;
        }
      };
      window.addEventListener('pointerdown', unlock, true);
      window.addEventListener('keydown', unlock, true);
    }
  }
  resumeIfNeeded(sharedCtx);
  return sharedCtx;
}
