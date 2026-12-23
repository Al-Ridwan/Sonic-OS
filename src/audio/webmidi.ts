export interface MidiNoteEvent {
  type: 'on' | 'off';
  midi: number;
  velocity: number;
  timestamp: number;
}

export interface MidiControlEvent {
  type: 'sustain';
  down: boolean;
}

export interface MidiCcEvent {
  cc: number;
  value: number;
  channel: number;
}

export interface MidiOutputInfo {
  id: string;
  name: string;
}

export interface MidiHubConnection {
  inputNames: string[];
  outputs: MidiOutputInfo[];
  sendNoteOn: (outputId: string, midi: number, velocity?: number, channel?: number) => void;
  sendNoteOff: (outputId: string, midi: number, channel?: number) => void;
  sendChord: (outputId: string, midiNotes: number[], durationMs?: number) => void;
  disconnect: () => void;
}

export async function connectGlobalWebMidi(
  onNote: (ev: MidiNoteEvent) => void,
  onControl?: (ev: MidiControlEvent) => void,
  onDevicesChange?: (inputs: string[], outputs: MidiOutputInfo[]) => void,
  onCc?: (ev: MidiCcEvent) => void
): Promise<{ ok: true; connection: MidiHubConnection } | { ok: false; error: string }> {
  const nav = navigator as Navigator & {
    requestMIDIAccess?: () => Promise<MIDIAccess>;
  };

  if (!nav.requestMIDIAccess) {
    return {
      ok: false,
      error: 'Web MIDI API is not supported in this browser (use Chrome or Edge on Windows/Android).',
    };
  }

  try {
    const access = await nav.requestMIDIAccess();

    const handleMessage = (msg: MIDIMessageEvent) => {
      const data = msg.data;
      if (!data || data.length < 3) return;
      const status = data[0] & 0xf0;
      const channel = data[0] & 0x0f;
      const d1 = data[1];
      const d2 = data[2];

      if (status === 0x90 && d2 > 0) {
        onNote({ type: 'on', midi: d1, velocity: d2, timestamp: performance.now() });
      } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
        onNote({ type: 'off', midi: d1, velocity: 0, timestamp: performance.now() });
      } else if (status === 0xb0) {
        onCc?.({ cc: d1, value: d2, channel });
        if (d1 === 64) {
          onControl?.({ type: 'sustain', down: d2 >= 64 });
        }
      }
    };

    const bindInputs = () => {
      const inputNames: string[] = [];
      const outputs: MidiOutputInfo[] = [];
      access.inputs.forEach(input => {
        inputNames.push(input.name ?? 'MIDI Input');
        input.onmidimessage = handleMessage;
      });
      access.outputs.forEach(output => {
        outputs.push({ id: output.id, name: output.name ?? 'MIDI Output' });
      });
      return { inputNames, outputs };
    };

    const initial = bindInputs();
    access.onstatechange = () => {
      const updated = bindInputs();
      onDevicesChange?.(updated.inputNames, updated.outputs);
    };

    const getOutput = (outputId: string): MIDIOutput | undefined => access.outputs.get(outputId);

    const sendNoteOn = (outputId: string, midi: number, velocity = 92, channel = 0) => {
      const out = getOutput(outputId);
      if (!out) return;
      out.send([0x90 | (channel & 0x0f), midi & 0x7f, velocity & 0x7f]);
    };

    const sendNoteOff = (outputId: string, midi: number, channel = 0) => {
      const out = getOutput(outputId);
      if (!out) return;
      out.send([0x80 | (channel & 0x0f), midi & 0x7f, 0]);
    };

    const sendChord = (outputId: string, midiNotes: number[], durationMs = 1800) => {
      const out = getOutput(outputId);
      if (!out) return;
      midiNotes.forEach(m => sendNoteOn(outputId, m, 90));
      window.setTimeout(() => {
        midiNotes.forEach(m => sendNoteOff(outputId, m));
      }, durationMs);
    };

    return {
      ok: true,
      connection: {
        inputNames: initial.inputNames,
        outputs: initial.outputs,
        sendNoteOn,
        sendNoteOff,
        sendChord,
        disconnect: () => {
          access.onstatechange = null;
          access.inputs.forEach(i => {
            i.onmidimessage = null;
          });
        },
      },
    };
  } catch {
    return { ok: false, error: 'MIDI access was denied or no MIDI devices were found.' };
  }
}

// Backwards-compatible helper export
export async function connectWebMidi(onNote: (ev: MidiNoteEvent) => void) {
  const res = await connectGlobalWebMidi(onNote);
  if (!res.ok) return res;
  return {
    ok: true as const,
    connection: {
      deviceNames: res.connection.inputNames,
      disconnect: res.connection.disconnect,
    },
  };
}
