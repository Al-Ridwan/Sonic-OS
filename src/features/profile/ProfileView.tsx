import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, LogIn, UserPlus } from 'lucide-react';
import { Button, Notice, Panel } from '../../components/ui';
import { isCloudConfigured } from '../../sync/client';
import {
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

  useEffect(() => subscribeAuth(user => setUserEmail(user?.email ?? null)), []);
  useEffect(() => subscribeSyncStatus(setStatus), []);

  const submit = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'signup') {
        await signUpWithPassword(email.trim(), password);
        setMessage('Account created. If email confirmation is on, check your inbox, then sign in.');
      } else {
        await signInWithPassword(email.trim(), password);
        setMessage('Signed in. Local studio data will sync to your account.');
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not complete sign-in.');
    } finally {
      setBusy(false);
    }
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
          <p className="text-xs text-slate-300">Signed in as {userEmail}. localStorage remains the offline cache.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="neon" disabled={busy || !status.online} onClick={() => void syncNow()}>
              Sync now
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void signOutCloud()
                  .catch(err => setMessage(err instanceof Error ? err.message : 'Sign-out failed'))
                  .finally(() => setBusy(false));
              }}
            >
              Sign out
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
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
          />
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
          />
          <Button
            variant="neon"
            disabled={busy || !email.trim() || password.length < 6 || !isCloudConfigured()}
            onClick={() => void submit()}
          >
            {mode === 'signup' ? 'Create account' : 'Sign in'}
          </Button>
        </Panel>
      )}
    </div>
  );
};
