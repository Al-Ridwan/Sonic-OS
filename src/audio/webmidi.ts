export interface MidiNoteEvent {
  type: 'on' | 'off';
  midi: number;
  velocity: number;
}

export interface MidiConnection {
  deviceNames: string[];
  disconnect: () => void;
}

export async function connectWebMidi(
  onNote: (ev: MidiNoteEvent) => void
): Promise<{ ok: true; connection: MidiConnection } | { ok: false; error: string }> {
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
    const deviceNames: string[] = [];
    const inputs: MIDIInput[] = [];

    const handleMessage = (msg: MIDIMessageEvent) => {
      const data = msg.data;
      if (!data || data.length < 3) return;
      const status = data[0] & 0xf0;
      const midi = data[1];
      const velocity = data[2];
      if (status === 0x90 && velocity > 0) {
        onNote({ type: 'on', midi, velocity });
      } else if (status === 0x80 || (status === 0x90 && velocity === 0)) {
        onNote({ type: 'off', midi, velocity: 0 });
      }
    };

    access.inputs.forEach(input => {
      deviceNames.push(input.name ?? 'MIDI Device');
      input.onmidimessage = handleMessage;
      inputs.push(input);
    });

    return {
      ok: true,
      connection: {
        deviceNames,
        disconnect: () => {
          inputs.forEach(i => {
            i.onmidimessage = null;
          });
        },
      },
    };
  } catch {
    return { ok: false, error: 'MIDI access was denied or no MIDI controller was detected.' };
  }
}
