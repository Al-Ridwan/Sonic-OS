import type { AppTab } from '../context/AppContext';

export interface TourStep {
  tab: AppTab;
  title: string;
  body: string;
  tryIt: string;
}

export const TOUR_DONE_KEY = 'sonic-os-tour-done-v1';

export const TOUR_STEPS: TourStep[] = [
  { tab: 'home', title: 'Studio Cockpit', body: 'Launch any tool from the cards, Studio Lab, or the sidebar. Ctrl+K jumps anywhere.', tryIt: 'Open the Tuner card or press Ctrl+K.' },
  { tab: 'tuner', title: 'Tuner', body: 'Play a string and watch the strobe settle on pitch.', tryIt: 'Allow the mic, then play one note.' },
  { tab: 'drummachine', title: 'Drum Machine', body: 'Program pads or play the acoustic kit.', tryIt: 'Hit the kick pad.' },
  { tab: 'synthfx', title: 'Synth & FX', body: 'Shape the oscillator, filter, and envelope, then play the keyboard.', tryIt: 'Play a key and move cutoff.' },
  { tab: 'session', title: 'Session Recorder', body: 'Arm record, play any tool, then bounce the take from the timeline.', tryIt: 'Press Record session, play a note, then stop.' },
  { tab: 'takes', title: 'Timing Practice', body: 'Start a take, tap the large pad with the pulse, then read the score.', tryIt: 'Start a take and tap four beats.' },
  { tab: 'midilearn', title: 'MIDI Learn', body: 'Controls are grouped by mixer, synth, sliders, and menus. Arm one, then move a hardware knob.', tryIt: 'Arm a control, or right-click a slider.' },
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
