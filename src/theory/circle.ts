import { mod12, pitchClassToName } from './notes';

export interface DiatonicChord {
  roman: string;
  rootPc: number;
  qualityId: string;
  symbol: string;
}

export interface CircleKeyDef {
  index: number;
  majorName: string;
  minorName: string;
  rootPc: number;
  minorRootPc: number;
  accidentals: string;
  preferFlats: boolean;
  diatonicMajor: DiatonicChord[];
  diatonicMinor: DiatonicChord[];
}

const RAW_CIRCLE = [
  { maj: 'C', min: 'Am', root: 0, acc: '0', flats: false },
  { maj: 'G', min: 'Em', root: 7, acc: '1♯', flats: false },
  { maj: 'D', min: 'Bm', root: 2, acc: '2♯', flats: false },
  { maj: 'A', min: 'F#m', root: 9, acc: '3♯', flats: false },
  { maj: 'E', min: 'C#m', root: 4, acc: '4♯', flats: false },
  { maj: 'B', min: 'G#m', root: 11, acc: '5♯', flats: false },
  { maj: 'Gb', min: 'Ebm', root: 6, acc: '6♭', flats: true },
  { maj: 'Db', min: 'Bbm', root: 1, acc: '5♭', flats: true },
  { maj: 'Ab', min: 'Fm', root: 8, acc: '4♭', flats: true },
  { maj: 'Eb', min: 'Cm', root: 3, acc: '3♭', flats: true },
  { maj: 'Bb', min: 'Gm', root: 10, acc: '2♭', flats: true },
  { maj: 'F', min: 'Dm', root: 5, acc: '1♭', flats: true },
];

const MAJOR_DEGREES = [
  { roman: 'I', semi: 0, qualityId: 'Major', suffix: '' },
  { roman: 'ii', semi: 2, qualityId: 'Minor', suffix: 'm' },
  { roman: 'iii', semi: 4, qualityId: 'Minor', suffix: 'm' },
  { roman: 'IV', semi: 5, qualityId: 'Major', suffix: '' },
  { roman: 'V', semi: 7, qualityId: 'Major', suffix: '' },
  { roman: 'vi', semi: 9, qualityId: 'Minor', suffix: 'm' },
  { roman: 'vii°', semi: 11, qualityId: 'dim', suffix: 'dim' },
];

const MINOR_DEGREES = [
  { roman: 'i', semi: 0, qualityId: 'Minor', suffix: 'm' },
  { roman: 'ii°', semi: 2, qualityId: 'dim', suffix: 'dim' },
  { roman: 'III', semi: 3, qualityId: 'Major', suffix: '' },
  { roman: 'iv', semi: 5, qualityId: 'Minor', suffix: 'm' },
  { roman: 'v', semi: 7, qualityId: 'Minor', suffix: 'm' },
  { roman: 'VI', semi: 8, qualityId: 'Major', suffix: '' },
  { roman: 'VII', semi: 10, qualityId: 'Major', suffix: '' },
];

export const CIRCLE_OF_FIFTHS: CircleKeyDef[] = RAW_CIRCLE.map((item, index) => {
  const minorRootPc = mod12(item.root + 9);
  return {
    index,
    majorName: item.maj,
    minorName: item.min,
    rootPc: item.root,
    minorRootPc,
    accidentals: item.acc,
    preferFlats: item.flats,
    diatonicMajor: MAJOR_DEGREES.map(d => {
      const r = mod12(item.root + d.semi);
      return {
        roman: d.roman,
        rootPc: r,
        qualityId: d.qualityId,
        symbol: pitchClassToName(r, item.flats) + d.suffix,
      };
    }),
    diatonicMinor: MINOR_DEGREES.map(d => {
      const r = mod12(minorRootPc + d.semi);
      return {
        roman: d.roman,
        rootPc: r,
        qualityId: d.qualityId,
        symbol: pitchClassToName(r, item.flats) + d.suffix,
      };
    }),
  };
});
