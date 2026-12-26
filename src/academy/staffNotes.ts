export type ClefType = 'treble' | 'bass';

export interface StaffNoteDef {
  id: string;
  midi: number;
  label: string;
  clef: ClefType;
  /** Diatonic step relative to bottom line of the staff (0 = E4 on treble, G2 on bass) */
  stepFromBottomLine: number;
  accidental?: '#' | 'b';
}

export const TREBLE_NOTES: StaffNoteDef[] = [
  { id: 't-C4', midi: 60, label: 'C4', clef: 'treble', stepFromBottomLine: -2 },
  { id: 't-D4', midi: 62, label: 'D4', clef: 'treble', stepFromBottomLine: -1 },
  { id: 't-E4', midi: 64, label: 'E4', clef: 'treble', stepFromBottomLine: 0 },
  { id: 't-F4', midi: 65, label: 'F4', clef: 'treble', stepFromBottomLine: 1 },
  { id: 't-G4', midi: 67, label: 'G4', clef: 'treble', stepFromBottomLine: 2 },
  { id: 't-A4', midi: 69, label: 'A4', clef: 'treble', stepFromBottomLine: 3 },
  { id: 't-B4', midi: 71, label: 'B4', clef: 'treble', stepFromBottomLine: 4 },
  { id: 't-C5', midi: 72, label: 'C5', clef: 'treble', stepFromBottomLine: 5 },
  { id: 't-D5', midi: 74, label: 'D5', clef: 'treble', stepFromBottomLine: 6 },
  { id: 't-E5', midi: 76, label: 'E5', clef: 'treble', stepFromBottomLine: 7 },
  { id: 't-F5', midi: 77, label: 'F5', clef: 'treble', stepFromBottomLine: 8 },
  { id: 't-G5', midi: 79, label: 'G5', clef: 'treble', stepFromBottomLine: 9 },
  { id: 't-A5', midi: 81, label: 'A5', clef: 'treble', stepFromBottomLine: 10 },
];

export const BASS_NOTES: StaffNoteDef[] = [
  { id: 'b-E2', midi: 40, label: 'E2', clef: 'bass', stepFromBottomLine: -2 },
  { id: 'b-F2', midi: 41, label: 'F2', clef: 'bass', stepFromBottomLine: -1 },
  { id: 'b-G2', midi: 43, label: 'G2', clef: 'bass', stepFromBottomLine: 0 },
  { id: 'b-A2', midi: 45, label: 'A2', clef: 'bass', stepFromBottomLine: 1 },
  { id: 'b-B2', midi: 47, label: 'B2', clef: 'bass', stepFromBottomLine: 2 },
  { id: 'b-C3', midi: 48, label: 'C3', clef: 'bass', stepFromBottomLine: 3 },
  { id: 'b-D3', midi: 50, label: 'D3', clef: 'bass', stepFromBottomLine: 4 },
  { id: 'b-E3', midi: 52, label: 'E3', clef: 'bass', stepFromBottomLine: 5 },
  { id: 'b-F3', midi: 53, label: 'F3', clef: 'bass', stepFromBottomLine: 6 },
  { id: 'b-G3', midi: 55, label: 'G3', clef: 'bass', stepFromBottomLine: 7 },
  { id: 'b-A3', midi: 57, label: 'A3', clef: 'bass', stepFromBottomLine: 8 },
  { id: 'b-B3', midi: 59, label: 'B3', clef: 'bass', stepFromBottomLine: 9 },
  { id: 'b-C4', midi: 60, label: 'C4', clef: 'bass', stepFromBottomLine: 10 },
];
