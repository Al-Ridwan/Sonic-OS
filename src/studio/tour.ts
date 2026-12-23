import type { AppTab } from '../context/AppContext';

export interface TourStep {
  tab: AppTab;
  title: string;
  body: string;
  tryIt: string;
}

export const TOUR_DONE_KEY = 'sonic-os-tour-done-v1';

export const TOUR_STEPS: TourStep[] = [
  { tab: 'home', title: 'Studio Cockpit', body: 'This is home base. Launch any tool from the cards or the sidebar.', tryIt: 'Open the Tuner card or press Ctrl+K.' },
  { tab: 'tuner', title: 'Tuner', body: 'Play a string and watch the strobe settle on pitch.', tryIt: 'Allow the mic, then play one note.' },
  { tab: 'kalimba', title: 'Kalimba', body: 'Tap tines or use the QWERTY row to play.', tryIt: 'Play the 1-3-5 kalimba chime.' },
  { tab: 'midi', title: 'Piano Coach', body: 'Follow a lesson or free-play the 88-key board.', tryIt: 'Click middle C.' },
  { tab: 'chords', title: 'Chord Dictionary', body: 'Look up any chord and hear the voicing.', tryIt: 'Search Cmaj7 and press play.' },
  { tab: 'chordbook', title: 'Chord Book', body: 'Keep songs and progressions offline.', tryIt: 'Open a starter song.' },
  { tab: 'circle', title: 'Circle of Fifths', body: 'See relatives, dominants, and borrowed color.', tryIt: 'Click G on the circle.' },
  { tab: 'scales', title: 'Scales', body: 'Hear a scale and see it on the fretboard.', tryIt: 'Play C major.' },
  { tab: 'reference', title: 'Theory Guide', body: 'Quick answers for intervals, modes, and forms.', tryIt: 'Open one reference card.' },
  { tab: 'trainer', title: 'Note Trainer', body: 'Name notes on keys or frets against the clock.', tryIt: 'Start one round.' },
  { tab: 'practice', title: 'Ear & Drone', body: 'Hold a drone and match intervals by ear.', tryIt: 'Start the drone.' },
  { tab: 'metronome', title: 'Metronome', body: 'Set tempo, accents, and gap-click practice.', tryIt: 'Start the click.' },
  { tab: 'takes', title: 'Timing Practice', body: 'Record taps and get a timing score against the grid.', tryIt: 'Start a take and tap four beats.' },
  { tab: 'slowdowner', title: 'Slowdowner', body: 'Load audio, loop a bar, and split stems.', tryIt: 'Drop in a short audio file.' },
  { tab: 'telemetry', title: 'Groove Lab', body: 'Extract a groove and watch timing telemetry.', tryIt: 'Open the groove extractor.' },
  { tab: 'transposer', title: 'Transposer', body: 'Move a song to a new key and jam with the band.', tryIt: 'Transpose a line up a step.' },
  { tab: 'looper', title: 'Looper', body: 'Layer four quantized tracks.', tryIt: 'Arm track 1 and record a bar.' },
  { tab: 'drummachine', title: 'Drum Machine', body: 'Program pads or play the acoustic kit.', tryIt: 'Hit the kick pad.' },
  { tab: 'songwriter', title: 'Songwriter', body: 'Arrange MIDI ideas into a sketch.', tryIt: 'Add one chord to the timeline.' },
  { tab: 'songbook', title: 'Songbook', body: 'Stage mode, autoscroll, and OLED black.', tryIt: 'Open stage mode.' },
  { tab: 'fxrack', title: 'FX Rack', body: 'Drive a live pedalboard into a 3D room.', tryIt: 'Enable one pedal.' },
  { tab: 'transcriber', title: 'Transcriber', body: 'Turn audio into MIDI, TAB, or kalimba tabs.', tryIt: 'Start a short listen.' },
  { tab: 'microtonal', title: 'Microtonal', body: 'Load Scala tunings and hear the difference.', tryIt: 'Pick a non-12-TET scale.' },
  { tab: 'resynth', title: 'Resynth Reel', body: 'Granular freeze and riff-reel capture.', tryIt: 'Load a grain source.' },
  { tab: 'bandsync', title: 'Band Mesh', body: 'Share BPM and cues over local WebRTC.', tryIt: 'Create a host offer.' },
  { tab: 'ailabs', title: 'AI Hub', body: 'Waterfall, RT60, posture cam, and pack tools.', tryIt: 'Open one lab panel.' },
  { tab: 'synthfx', title: 'Synth & FX', body: 'Shape a subtractive voice and the studio FX rack.', tryIt: 'Play a note and move cutoff.' },
  { tab: 'progression', title: 'Progression Builder', body: 'Type chords and auto-build bass and drums.', tryIt: 'Generate C G Am F.' },
  { tab: 'session', title: 'Session Recorder', body: 'Capture a multitrack take and bounce WAV.', tryIt: 'Arm record, play, then stop.' },
  { tab: 'snapshots', title: 'Snapshots', body: 'Save and recall the whole studio, not one patch.', tryIt: 'Save a snapshot.' },
  { tab: 'midilearn', title: 'MIDI Learn', body: 'Every slider, knob, checkbox, and menu on the current screen can be mapped.', tryIt: 'Right-click a slider, then move a hardware knob.' },
  { tab: 'profile', title: 'Profile', body: 'Optional cloud sync. The studio still works signed out.', tryIt: 'Read the cloud status line.' },
];

export function isTourDone(): boolean {
  try {
    return localStorage.getItem(TOUR_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markTourDone(): void {
  try {
    localStorage.setItem(TOUR_DONE_KEY, '1');
  } catch {
    // ignore
  }
}
