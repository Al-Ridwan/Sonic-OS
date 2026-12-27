import React, { useEffect, useRef, useState } from 'react';
import { Wifi, Radio, Send, Usb, Copy, Check } from 'lucide-react';
import { requestConfirm, showToast } from '../../components/studioDialogBus';
import { useStudio } from '../../context/AppContext';
import { useSyncRefresh } from '../../sync/refresh';

interface SyncPacket {
  type: 'bpm' | 'cue' | 'song';
  bpm?: number;
  message?: string;
}

interface HardwarePatch {
  id: string;
  name: string;
  program: number;
  sysexHex: string;
}

const SYSEX_STORAGE_KEY = 'sonic-os-sysex-patches-v1';

export const BandSyncView: React.FC = () => {
  const { bpm, setBpm } = useStudio();

  // Serverless WebRTC P2P Band Sync state
  const [role, setRole] = useState<'idle' | 'host' | 'guest'>('idle');
  const [localSignal, setLocalSignal] = useState('');
  const [remoteSignal, setRemoteSignal] = useState('');
  const [peerConnected, setPeerConnected] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cueLog, setCueLog] = useState<string[]>([]);

  // WebMIDI SysEx & Program Change Hardware Librarian state
  const [sysexReady, setSysexReady] = useState(false);
  const [sysexOutputs, setSysexOutputs] = useState<{ id: string; name: string }[]>([]);
  const [selectedOutId, setSelectedOutId] = useState('');
  const [programNum, setProgramNum] = useState(0);
  const [sysexHex, setSysexHex] = useState('F0 7E 7F 06 01 F7');
  const [patchName, setPatchName] = useState('Clean Studio Preset');
  const [patches, setPatches] = useState<HardwarePatch[]>(() => {
    try {
      const raw = localStorage.getItem(SYSEX_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as HardwarePatch[]) : [];
    } catch {
      return [];
    }
  });
  const [hwMsg, setHwMsg] = useState<string | null>(null);

  useSyncRefresh(() => {
    try {
      const raw = localStorage.getItem(SYSEX_STORAGE_KEY);
      setPatches(raw ? (JSON.parse(raw) as HardwarePatch[]) : []);
    } catch {
      setPatches([]);
    }
  });

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const midiAccessRef = useRef<MIDIAccess | null>(null);
  const signalTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const cleanupPeer = () => {
    if (signalTimerRef.current !== null) {
      window.clearTimeout(signalTimerRef.current);
      signalTimerRef.current = null;
    }
    dcRef.current?.close();
    pcRef.current?.close();
    dcRef.current = null;
    pcRef.current = null;
    setPeerConnected(false);
    setRole('idle');
  };

  useEffect(
    () => () => {
      cleanupPeer();
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    []
  );

  const wireDataChannel = (dc: RTCDataChannel) => {
    dcRef.current = dc;
    dc.onopen = () => {
      setPeerConnected(true);
      setCueLog(prev => ['Connected to Band Sync Mesh!', ...prev.slice(0, 7)]);
    };
    dc.onclose = () => setPeerConnected(false);
    dc.onmessage = e => {
      try {
        const raw = String(e.data);
        if (raw.length > 512) return;
        const pkt = JSON.parse(raw) as SyncPacket;
        if (pkt.type === 'bpm' && typeof pkt.bpm === 'number' && Number.isFinite(pkt.bpm)) {
          const safeBpm = Math.max(20, Math.min(300, Math.round(pkt.bpm)));
          setBpm(safeBpm);
          setCueLog(prev => [`Master synced BPM -> ${safeBpm}`, ...prev.slice(0, 7)]);
        } else if (pkt.type === 'cue' && typeof pkt.message === 'string' && pkt.message.trim()) {
          const safeCue = pkt.message.trim().slice(0, 140);
          setCueLog(prev => [`Stage Cue: ${safeCue}`, ...prev.slice(0, 7)]);
        }
      } catch {
        // ignore malformed packets
      }
    };
  };

  const startHostOffer = async () => {
    cleanupPeer();
    try {
      const pc = new RTCPeerConnection({ iceServers: [] }); // 100% local LAN / zero cloud STUN
      pcRef.current = pc;
      setRole('host');
      const dc = pc.createDataChannel('sonic-os-band-sync');
      wireDataChannel(dc);

      pc.onicecandidate = () => {
        if (pc.iceGatheringState === 'complete' && pc.localDescription) {
          setLocalSignal(btoa(JSON.stringify(pc.localDescription)));
        }
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      signalTimerRef.current = window.setTimeout(() => {
        signalTimerRef.current = null;
        if (pc.localDescription) {
          setLocalSignal(btoa(JSON.stringify(pc.localDescription)));
        }
      }, 350);
    } catch {
      setCueLog(prev => ['Could not create WebRTC offer in this browser.', ...prev.slice(0, 7)]);
      cleanupPeer();
    }
  };

  const acceptOfferAsGuest = async () => {
    if (!remoteSignal.trim()) return;
    cleanupPeer();
    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      pcRef.current = pc;
      setRole('guest');
      pc.ondatachannel = ev => wireDataChannel(ev.channel);
      pc.onicecandidate = () => {
        if (pc.iceGatheringState === 'complete' && pc.localDescription) {
          setLocalSignal(btoa(JSON.stringify(pc.localDescription)));
        }
      };
      const desc = JSON.parse(atob(remoteSignal.trim())) as RTCSessionDescriptionInit;
      await pc.setRemoteDescription(desc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      signalTimerRef.current = window.setTimeout(() => {
        signalTimerRef.current = null;
        if (pc.localDescription) {
          setLocalSignal(btoa(JSON.stringify(pc.localDescription)));
        }
      }, 350);
    } catch {
      setCueLog(prev => ['Invalid Offer code pasted.', ...prev.slice(0, 7)]);
      cleanupPeer();
    }
  };

  const finalizeHostAnswer = async () => {
    if (!pcRef.current || !remoteSignal.trim()) return;
    try {
      const desc = JSON.parse(atob(remoteSignal.trim())) as RTCSessionDescriptionInit;
      await pcRef.current.setRemoteDescription(desc);
    } catch {
      setCueLog(prev => ['Invalid Answer code pasted.', ...prev.slice(0, 7)]);
    }
  };

  const sendSyncPacket = (pkt: SyncPacket) => {
    if (dcRef.current?.readyState === 'open') {
      dcRef.current.send(JSON.stringify(pkt));
      setCueLog(prev => [`Sent: ${pkt.type === 'bpm' ? `${pkt.bpm} BPM` : pkt.message}`, ...prev.slice(0, 7)]);
    }
  };

  // WebMIDI SysEx Hardware Librarian
  const connectSysexMidi = async () => {
    setHwMsg(null);
    if (!navigator.requestMIDIAccess) {
      setHwMsg('Web MIDI is not supported in this browser (use Chrome or Edge).');
      return;
    }
    try {
      const access = await navigator.requestMIDIAccess({ sysex: true });
      midiAccessRef.current = access;
      const outs = Array.from(access.outputs.values()).map(o => ({
        id: o.id,
        name: o.name || o.id,
      }));
      setSysexOutputs(outs);
      if (outs[0]) setSelectedOutId(outs[0].id);
      setSysexReady(true);
      setHwMsg(`Connected with SysEx enabled (${outs.length} hardware outputs found).`);
    } catch {
      setHwMsg('SysEx permission denied or no MIDI hardware connected.');
    }
  };

  const sendProgramChange = (prog: number) => {
    const out = midiAccessRef.current?.outputs.get(selectedOutId);
    if (!out) {
      setHwMsg('Select a connected MIDI hardware output first.');
      return;
    }
    out.send([0xc0, Math.max(0, Math.min(127, prog))]);
    setHwMsg(`Sent MIDI Program Change #${prog} to ${out.name || 'device'}.`);
  };

  const sendRawSysex = async (hex: string) => {
    const out = midiAccessRef.current?.outputs.get(selectedOutId);
    if (!out) {
      setHwMsg('Select a connected MIDI hardware output first.');
      return;
    }
    const tokens = hex.trim().split(/\s+/).filter(Boolean);
    if (tokens.length < 2 || tokens.length > 4096 || !tokens.every(t => /^[0-9a-fA-F]{1,2}$/.test(t))) {
      setHwMsg('Invalid SysEx hex format (use space-separated 2-digit hex bytes, max 4096 bytes).');
      return;
    }
    const bytes = tokens.map(h => parseInt(h, 16));
    if (bytes[0] !== 0xf0 || bytes[bytes.length - 1] !== 0xf7) {
      setHwMsg('SysEx must start with F0 and end with F7 (hex bytes separated by spaces).');
      return;
    }
    const interior = bytes.slice(1, -1);
    if (interior.some(b => b > 0x7f)) {
      setHwMsg('All SysEx data bytes between F0 and F7 must be 7-bit (00–7F).');
      return;
    }
    const ok = await requestConfirm({
      title: 'Send Raw MIDI SysEx?',
      message: `Transmit ${bytes.length}-byte raw SysEx message to "${out.name || 'MIDI device'}"? Raw SysEx can modify or reset hardware patches.`,
      confirmLabel: 'Send SysEx',
      tone: 'danger',
    });
    if (!ok) return;
    out.send(bytes);
    const msg = `Sent ${bytes.length}-byte SysEx message to ${out.name || 'device'}.`;
    setHwMsg(msg);
    showToast(msg, 'success');
  };

  const saveHardwarePatch = () => {
    const next: HardwarePatch[] = [
      { id: `hw-${Date.now()}`, name: patchName.trim() || `Patch ${programNum}`, program: programNum, sysexHex },
      ...patches,
    ];
    setPatches(next);
    try {
      localStorage.setItem(SYSEX_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setHwMsg(`Saved "${patchName}" offline to Hardware Librarian.`);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
          <Wifi className="w-5 h-5 text-cyan-400" />
          Zero-Server Band Sync Mesh &amp; Hardware SysEx Librarian
        </h1>
        <p className="text-xs text-slate-400">
          Sync BPM &amp; stage cues over local P2P WebRTC DataChannels (zero cloud) + control physical MIDI pedals &amp; synths via SysEx
        </p>
      </div>

      {/* SECTION 1: WEBRTC BAND SYNC MESH */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-cyan-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className={`w-4 h-4 ${peerConnected ? 'text-emerald-400 animate-pulse' : 'text-slate-400'}`} />
            <h2 className="text-sm font-bold text-white">
              1. Local P2P Band Sync Mesh ({peerConnected ? 'LOCKED' : role.toUpperCase()})
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={startHostOffer} className="btn-neon px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer">
              Create Host Offer
            </button>
            <button
              onClick={acceptOfferAsGuest}
              className="px-3 py-1.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 text-xs font-semibold text-fuchsia-200 cursor-pointer"
            >
              Join as Guest
            </button>
            {role === 'host' && (
              <button
                onClick={finalizeHostAnswer}
                className="px-3 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-200 cursor-pointer"
              >
                Complete Handshake
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Your Local Code (share with bandmate)</span>
              {localSignal && (
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(localSignal).catch(() => {});
                    setCopied(true);
                    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
                    copyTimerRef.current = window.setTimeout(() => {
                      copyTimerRef.current = null;
                      setCopied(false);
                    }, 1200);
                  }}
                  className="text-cyan-300 flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              )}
            </div>
            <textarea
              readOnly
              rows={2}
              value={localSignal}
              placeholder="Click 'Create Host Offer' or 'Join as Guest' to generate local LAN handshake code..."
              className="w-full rounded-xl bg-[#060a14] border border-slate-800 p-2 font-mono text-[10px] text-cyan-200"
            />
          </div>

          <div className="space-y-1">
            <div className="text-[11px] text-slate-400">Paste Bandmate&apos;s Offer / Answer Code</div>
            <textarea
              rows={2}
              value={remoteSignal}
              onChange={e => setRemoteSignal(e.target.value)}
              placeholder="Paste bandmate's code here..."
              className="w-full rounded-xl bg-[#060a14] border border-cyan-500/30 p-2 font-mono text-[10px] text-white outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            disabled={!peerConnected}
            onClick={() => sendSyncPacket({ type: 'bpm', bpm })}
            className="px-3 py-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-xs text-cyan-200 flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" /> Broadcast {bpm} BPM
          </button>
          <button
            disabled={!peerConnected}
            onClick={() => sendSyncPacket({ type: 'cue', message: 'COUNT-IN: 1 — 2 — 3 — 4!' })}
            className="px-3 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-200 cursor-pointer disabled:opacity-40"
          >
            Flash Count-In Cue
          </button>
          <button
            disabled={!peerConnected}
            onClick={() => sendSyncPacket({ type: 'cue', message: 'NEXT SECTION / CHORUS!' })}
            className="px-3 py-1.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 text-xs text-fuchsia-200 cursor-pointer disabled:opacity-40"
          >
            Next Section Cue
          </button>
        </div>

        {cueLog.length > 0 && (
          <div className="rounded-xl bg-[#060a14] border border-slate-800 p-2.5 space-y-1 font-mono text-[11px] text-emerald-300">
            {cueLog.map((c, i) => (
              <div key={i}>&rsaquo; {c}</div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: WEBMIDI SYSEX & HARDWARE PATCH LIBRARIAN */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-fuchsia-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Usb className="w-4 h-4 text-fuchsia-400" />
              2. Hardware Multi-FX &amp; Synth Patch Librarian (WebMIDI SysEx)
            </h2>
            <p className="text-xs text-slate-400">
              Send Program Changes &amp; SysEx dumps to Boss, Line 6, Zoom pedals or hardware keyboards
            </p>
          </div>
          <button
            onClick={connectSysexMidi}
            className="btn-neon px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
          >
            {sysexReady ? 'Refresh SysEx Devices' : 'Enable WebMIDI SysEx'}
          </button>
        </div>

        {hwMsg && (
          <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-200">
            {hwMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <select
            value={selectedOutId}
            onChange={e => setSelectedOutId(e.target.value)}
            className="rounded-xl bg-[#060a14] border border-slate-700 px-3 py-2 text-cyan-200"
          >
            <option value="">{sysexOutputs.length ? 'Select MIDI Output' : 'No MIDI Hardware Detected'}</option>
            {sysexOutputs.map(o => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>

          <div className="flex gap-1.5">
            <input
              type="number"
              min={0}
              max={127}
              value={programNum}
              onChange={e => setProgramNum(Number(e.target.value))}
              className="w-20 rounded-xl bg-[#060a14] border border-slate-700 px-2.5 py-1.5 font-mono text-white"
            />
            <button
              onClick={() => sendProgramChange(programNum)}
              className="flex-1 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 font-semibold cursor-pointer"
            >
              Send PC #{programNum}
            </button>
          </div>

          <button
            onClick={saveHardwarePatch}
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 font-semibold cursor-pointer"
          >
            Save Preset Offline
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            value={patchName}
            onChange={e => setPatchName(e.target.value)}
            placeholder="Preset Name..."
            className="rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white"
          />
          <input
            value={sysexHex}
            onChange={e => setSysexHex(e.target.value)}
            placeholder="SysEx Hex (F0 ... F7)"
            className="rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 font-mono text-xs text-fuchsia-200"
          />
          <button
            onClick={() => void sendRawSysex(sysexHex)}
            className="touch-target rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 text-xs text-fuchsia-200 font-semibold cursor-pointer"
          >
            Send Raw SysEx
          </button>
        </div>

        {patches.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {patches.map(p => (
              <div
                key={p.id}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-700 hover:border-cyan-400 text-xs text-slate-200"
              >
                <button
                  onClick={() => {
                    setProgramNum(p.program);
                    setSysexHex(p.sysexHex);
                    sendProgramChange(p.program);
                  }}
                  className="cursor-pointer"
                >
                  {p.name} (PC {p.program})
                </button>
                <button
                  onClick={() => {
                    const next = patches.filter(x => x.id !== p.id);
                    setPatches(next);
                    try {
                      localStorage.setItem(SYSEX_STORAGE_KEY, JSON.stringify(next));
                    } catch {
                      // ignore
                    }
                  }}
                  aria-label={`Delete patch ${p.name}`}
                  title={`Delete ${p.name}`}
                  className="text-slate-500 hover:text-rose-300 cursor-pointer pl-1"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
