import React, { useEffect, useState } from 'react';
import { Check, Cloud, CloudOff, LogIn, Palette, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { requestConfirm, showToast } from '../../components/studioDialogBus';
import { Button, Notice, Panel } from '../../components/ui';
import {
  applyStudioTheme,
  readStoredTheme,
  STUDIO_THEMES,
  THEME_CHANGED_EVENT,
  type StudioThemeId,
} from '../../studio/themes';
import { isCloudConfigured } from '../../sync/client';
import {
  deleteCloudData,
  getCurrentUser,
  getSyncStatus,
  signInWithPassword,
  signOutCloud,
  signUpWithPassword,
  subscribeAuth,
  subscribeSyncStatus,
  syncNow,
  type SyncStatus,
} from '../../sync/engine';

export const ProfileView: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(getCurrentUser()?.email ?? null);
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus());
  const [theme, setTheme] = useState<StudioThemeId>(() => readStoredTheme());

  useEffect(() => subscribeAuth(user => setUserEmail(user?.email ?? null)), []);
  useEffect(() => subscribeSyncStatus(setStatus), []);
  useEffect(() => {
    const onTheme = (e: Event) => {
      const next = (e as CustomEvent<StudioThemeId>).detail;
      if (next) setTheme(next);
    };
    window.addEventListener(THEME_CHANGED_EVENT, onTheme);
    return () => window.removeEventListener(THEME_CHANGED_EVENT, onTheme);
  }, []);

  const minPasswordLen = mode === 'signup' ? 8 : 6;

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (busy || !email.trim() || password.length < minPasswordLen || !isCloudConfigured()) return;
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'signup') {
        await signUpWithPassword(email.trim(), password);
        setPassword('');
        setMessage('Account created. If email confirmation is on, check your inbox, then sign in.');
      } else {
        await signInWithPassword(email.trim(), password);
        setPassword('');
        setMessage('Signed in. Local studio data will sync to your account.');
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not complete sign-in.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async (clearLocalData: boolean) => {
    if (clearLocalData) {
      const ok = await requestConfirm({
        title: 'Sign Out & Wipe Local Data?',
        message:
          'This removes all locally cached songs, snapshots, and Academy progress from this browser. Your cloud backup stays safe.',
        confirmLabel: 'Sign Out & Wipe',
        tone: 'danger',
      });
      if (!ok) return;
    }
    setBusy(true);
    setMessage(null);
    void signOutCloud({ clearLocalData })
      .then(() => {
        const msg = clearLocalData
          ? 'Signed out and wiped all local studio data from this browser.'
          : 'Signed out. Local studio cache remains on this device for offline use.';
        setMessage(msg);
        showToast(msg, 'success');
      })
      .catch(err => setMessage(err instanceof Error ? err.message : 'Sign-out failed'))
      .finally(() => setBusy(false));
  };

  const handleDeleteCloudData = async () => {
    const ok = await requestConfirm({
      title: 'Delete All Cloud Data?',
      message:
        'Permanently delete all your synced projects and settings from Supabase cloud? Local files on this device will not be deleted.',
      confirmLabel: 'Delete Cloud Data',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy(true);
    setMessage(null);
    void deleteCloudData()
      .then(() => {
        const msg = 'All synced cloud projects and settings have been deleted.';
        setMessage(msg);
        showToast(msg, 'warning');
      })
      .catch(err => setMessage(err instanceof Error ? err.message : 'Could not delete cloud data.'))
      .finally(() => setBusy(false));
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
          {status.signedIn ? <Cloud className="w-5 h-5 text-cyan-400" /> : <CloudOff className="w-5 h-5 text-slate-400" />}
          Profile &amp; Cloud Sync
        </h1>
        <p className="text-xs text-slate-400">
          The studio still works fully offline and signed out. Sign in only when you want projects backed up across devices.
        </p>
      </div>

      <Panel className="p-4 space-y-3">
        <div className="text-xs text-slate-300 space-y-1">
          <div>Cloud configured: {isCloudConfigured() ? 'Yes' : 'No — add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY'}</div>
          <div>Network: {status.online ? 'Online' : 'Offline'}</div>
          <div>Session: {userEmail ?? 'Signed out'}</div>
          <div>
            Last sync:{' '}
            {status.lastSyncedAt ? new Date(status.lastSyncedAt).toLocaleString() : 'Not yet'}
          </div>
        </div>
        {status.error && <Notice className="border-rose-400/40 bg-rose-500/10 text-rose-200">{status.error}</Notice>}
        {message && <Notice>{message}</Notice>}
      </Panel>

      {userEmail ? (
        <Panel className="p-4 space-y-3">
          <p className="text-xs text-slate-300">
            Signed in as <span className="font-mono text-cyan-300">{userEmail}</span>. On a shared device, use{' '}
            <strong className="text-white">Sign out &amp; wipe local data</strong> so private songs and settings are not left behind.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="neon" disabled={busy || !status.online} onClick={() => void syncNow()}>
              Sync now
            </Button>
            <Button disabled={busy} onClick={() => void handleSignOut(false)}>
              Sign out (keep offline cache)
            </Button>
            <Button
              disabled={busy}
              className="border-amber-400/40 text-amber-200 hover:bg-amber-500/15"
              onClick={() => void handleSignOut(true)}
            >
              Sign out &amp; wipe local data
            </Button>
            <Button
              disabled={busy || !status.online}
              className="border-rose-500/40 text-rose-200 hover:bg-rose-500/15 flex items-center gap-1.5"
              onClick={() => void handleDeleteCloudData()}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete cloud data
            </Button>
          </div>
        </Panel>
      ) : (
        <Panel className="p-4 space-y-3">
          <div className="flex gap-2">
            <Button variant="tab" active={mode === 'signin'} onClick={() => setMode('signin')}>
              <LogIn className="w-3.5 h-3.5" />
              Sign in
            </Button>
            <Button variant="tab" active={mode === 'signup'} onClick={() => setMode('signup')}>
              <UserPlus className="w-3.5 h-3.5" />
              Sign up
            </Button>
          </div>
          <form onSubmit={e => void submit(e)} className="space-y-2.5">
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            />
            <input
              type="password"
              name="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              minLength={minPasswordLen}
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'Password (min 8 characters)' : 'Password'}
              className="w-full rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            />
            {mode === 'signup' && (
              <p className="text-[11px] text-slate-400">
                Use at least 8 characters. Your studio data is isolated by Row Level Security to your account only.
              </p>
            )}
            <Button
              type="submit"
              variant="neon"
              disabled={busy || !email.trim() || password.length < minPasswordLen || !isCloudConfigured()}
            >
              {mode === 'signup' ? 'Create account' : 'Sign in'}
            </Button>
          </form>
        </Panel>
      )}

      <Panel className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
            <Palette className="w-4 h-4 text-cyan-300" />
            Visual Theme &amp; Studio Look
          </div>
          <span className="text-[11px] font-mono text-slate-400">Synced across devices</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {STUDIO_THEMES.map(t => {
            const selected = theme === t.id;
            const isLightCard = t.id === 'te';
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTheme(t.id);
                  applyStudioTheme(t.id, true);
                  showToast(`Switched studio look to ${t.name}`, 'success');
                }}
                className={`rounded-2xl p-3 border text-left transition cursor-pointer ${
                  selected
                    ? isLightCard
                      ? 'border-slate-900 ring-2 ring-orange-500/40'
                      : 'border-white/80 ring-2 ring-white/25'
                    : isLightCard
                      ? 'border-slate-400/70 hover:border-slate-700'
                      : 'border-white/10 hover:border-white/35'
                }`}
                style={{ background: t.previewBg }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: t.dot }} />
                    <span className="w-2 h-2 rounded-full opacity-80" style={{ backgroundColor: t.dot2 }} />
                  </div>
                  {selected && <Check className={`w-4 h-4 ${isLightCard ? 'text-slate-900' : 'text-white'}`} />}
                </div>
                <div className={`text-xs font-bold mt-2 ${isLightCard ? 'text-slate-900' : 'text-white'}`}>
                  {t.name}
                </div>
                <div className={`text-[11px] mt-0.5 leading-snug ${isLightCard ? 'text-slate-700' : 'text-slate-300'}`}>
                  {t.tagline}
                </div>
              </button>
            );
          })}
        </div>
      </Panel>

      <Panel className="p-4 space-y-1.5 border-emerald-500/25">
        <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          Privacy &amp; Data Handling
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Microphone audio, webcam frames, and MIDI input are processed strictly on your device and are never uploaded.
          Optional AI packs (Qwen/SmolLM Coach &amp; MediaPipe Hand Tracking) download model weights directly to your browser
          cache from Hugging Face, jsDelivr, or Google Storage only when you explicitly enable them.
        </p>
      </Panel>
    </div>
  );
};
