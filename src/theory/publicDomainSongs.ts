import type { SongEntry } from '../storage/store';

export interface PublicDomainSong extends SongEntry {
  genre: string;
}

/**
 * 20 Classic Public-Domain Songs (Folk, Blues, Gospel, Traditional, Classical)
 * 100% legal to bundle offline in SONIC.OS with inline [Chord] notation.
 */
export const PUBLIC_DOMAIN_SONGBOOK: PublicDomainSong[] = [
  {
    id: 'pd-rising-sun',
    title: 'House of the Rising Sun',
    artist: 'Traditional Folk',
    genre: 'Folk / Rock',
    key: 'A Minor',
    bpm: 78,
    capo: 0,
    updatedAt: 1700000100001,
    content:
      '[Am]There is a [C]house in [D]New Or[F]leans\n[Am]They call the [C]Rising [E7]Sun\n[Am]And it has been the [C]ruin of [D]many a poor [F]boy\n[Am]And God, I [E7]know I am [Am]one',
  },
  {
    id: 'pd-amazing-grace',
    title: 'Amazing Grace',
    artist: 'Traditional Hymn',
    genre: 'Gospel / Folk',
    key: 'G Major',
    bpm: 74,
    capo: 0,
    updatedAt: 1700000100002,
    content:
      '[G]Amazing [G7]grace, how [C]sweet the [G]sound\nThat saved a wretch like [D7]me\n[G]I once was [G7]lost, but [C]now am [G]found\nWas [Em]blind, but [D7]now I [G]see',
  },
  {
    id: 'pd-greensleeves',
    title: 'Greensleeves',
    artist: 'Traditional English',
    genre: 'Classical / Folk',
    key: 'A Minor',
    bpm: 86,
    capo: 0,
    updatedAt: 1700000100003,
    content:
      '[Am]Alas, my [G]love, you [F]do me [E7]wrong\n[Am]To cast me [C]off dis[G]courteously\n[Am]For I have [G]loved you [F]well and [E7]long\n[Am]Delighting [E7]in your [Am]company',
  },
  {
    id: 'pd-scarborough',
    title: 'Scarborough Fair',
    artist: 'Traditional English (Dorian)',
    genre: 'Folk / Dorian',
    key: 'A Dorian',
    bpm: 92,
    capo: 0,
    updatedAt: 1700000100004,
    content:
      '[Am]Are you going to [G]Scarborough [Am]Fair?\n[C]Parsley, [Am]sage, rose[C]mary and [D]thyme\n[Am]Remember [C]me to [G]one who lives [Am]there\n[Am]She once [G]was a true love of [Am]mine',
  },
  {
    id: 'pd-st-james',
    title: 'St. James Infirmary Blues',
    artist: 'Traditional Jazz / Blues',
    genre: 'Blues / Jazz',
    key: 'A Minor',
    bpm: 72,
    capo: 0,
    updatedAt: 1700000100005,
    content:
      '[Am]I went down to [E7]St. James In[Am]firmary\n[Dm]Saw my baby [Am]there\n[Am]Stretched out on a [F7]long white [E7]table\n[Am]So sweet, so [E7]cold, so [Am]fair',
  },
  {
    id: 'pd-wayfaring',
    title: 'Wayfaring Stranger',
    artist: 'Traditional American',
    genre: 'Folk / Americana',
    key: 'D Minor',
    bpm: 76,
    capo: 0,
    updatedAt: 1700000100006,
    content:
      '[Dm]I am a poor wayfaring stranger\n[Gm]Traveling through this world of [Dm]woe\n[Dm]Yet there is no sickness, toil nor danger\n[Bb]In that bright [A7]land to which I [Dm]go',
  },
  {
    id: 'pd-danny-boy',
    title: 'Danny Boy (Londonderry Air)',
    artist: 'Traditional Irish',
    genre: 'Celtic / Ballad',
    key: 'G Major',
    bpm: 68,
    capo: 0,
    updatedAt: 1700000100007,
    content:
      '[G]Oh Danny [G7]boy, the pipes, the pipes are [C]calling\n[G]From glen to [Em]glen, and down the mountain [D7]side\n[G]The summer is [G7]gone, and all the roses [C]falling\n[G]It is you, it is [D7]you must go and I must [G]bide',
  },
  {
    id: 'pd-whiskey-jar',
    title: 'Whiskey in the Jar',
    artist: 'Traditional Irish',
    genre: 'Celtic / Rock',
    key: 'G Major',
    bpm: 124,
    capo: 0,
    updatedAt: 1700000100008,
    content:
      '[G]As I was going over the [Em]far famed Kerry mountains\n[C]I met with Captain Farrell and his [G]money he was counting\n[D]Musha ring dum-a do dum-a da\n[G]Whack for my daddy-o, [C]whack for my daddy-o\n[G]There is whiskey [D]in the [G]jar',
  },
  {
    id: 'pd-auld-lang',
    title: 'Auld Lang Syne',
    artist: 'Traditional Scottish',
    genre: 'Folk / Classic',
    key: 'F Major',
    bpm: 84,
    capo: 0,
    updatedAt: 1700000100009,
    content:
      '[F]Should auld ac[C7]quaintance be forgot\n[Dm]And never brought to [Bb]mind?\n[F]Should auld ac[C7]quaintance be forgot\n[Dm]And [Bb]days of [C7]auld lang [F]syne',
  },
  {
    id: 'pd-careless-love',
    title: 'Careless Love Blues',
    artist: 'Traditional Blues',
    genre: 'Blues',
    key: 'C Major',
    bpm: 82,
    capo: 0,
    updatedAt: 1700000100010,
    content:
      '[C]Love, oh [G7]love, oh careless [C]love [C7]\n[F]Love, oh love, oh careless [C]love\n[C]Love, oh [E7]love, oh [Am]careless [F]love\n[C]See what [G7]careless love has [C]done',
  },
  {
    id: 'pd-midnight-special',
    title: 'Midnight Special',
    artist: 'Traditional Folk Blues',
    genre: 'Blues / Country',
    key: 'D Major',
    bpm: 112,
    capo: 0,
    updatedAt: 1700000100011,
    content:
      '[D]Let the Midnight [G]Special\n[D]Shine a light on [A7]me\n[D]Let the Midnight [G]Special\n[D]Shine an ever-loving [A7]light on [D]me',
  },
  {
    id: 'pd-shenandoah',
    title: 'Shenandoah',
    artist: 'Traditional American',
    genre: 'Folk / Ballad',
    key: 'C Major',
    bpm: 70,
    capo: 0,
    updatedAt: 1700000100012,
    content:
      '[C]Oh Shenan[F]doah, I [C]long to [Am]hear you\n[Dm]Away, you [G7]rolling [C]river\n[C]Oh Shenan[F]doah, I [C]long to [Am]see you\n[F]Away, I am [G7]bound away across the wide Mis[C]souri',
  },
  {
    id: 'pd-swing-low',
    title: 'Swing Low, Sweet Chariot',
    artist: 'Traditional Spiritual',
    genre: 'Gospel',
    key: 'D Major',
    bpm: 76,
    capo: 0,
    updatedAt: 1700000100013,
    content:
      '[D]Swing low, sweet [G]chari[D]ot\nComing for to carry me [A7]home\n[D]Swing low, sweet [G]chari[D]ot\nComing for to [A7]carry me [D]home',
  },
  {
    id: 'pd-red-river',
    title: 'Red River Valley',
    artist: 'Traditional Western',
    genre: 'Country / Folk',
    key: 'G Major',
    bpm: 94,
    capo: 0,
    updatedAt: 1700000100014,
    content:
      '[G]From this valley they say you are [D7]going\n[G]We will miss your bright eyes and sweet [C]smile\n[C]For they say you are taking the [G]sunshine\n[D7]That has brightened our pathway a[G]while',
  },
  {
    id: 'pd-wild-rover',
    title: 'The Wild Rover',
    artist: 'Traditional Irish',
    genre: 'Celtic / Folk',
    key: 'G Major',
    bpm: 116,
    capo: 0,
    updatedAt: 1700000100015,
    content:
      '[G]I have been a wild rover for many a [C]year\n[G]And I spent all my [D7]money on whiskey and [G]beer\n[D7]And it is no, nay, never\n[G]No, nay, never no [C]more\n[G]Will I play the wild [C]rover, [D7]no never no [G]more',
  },
  {
    id: 'pd-aura-lee',
    title: 'Aura Lee',
    artist: 'Traditional 1861',
    genre: 'Ballad / Classic',
    key: 'C Major',
    bpm: 76,
    capo: 0,
    updatedAt: 1700000100016,
    content:
      '[C]As the [D7]blackbird in the [G7]spring\n[G7]Neath the willow [C]tree\n[C]Sat and [D7]piped, I heard him [G7]sing\n[G7]Singing Aura [C]Lee',
  },
  {
    id: 'pd-circle-unbroken',
    title: 'Will the Circle Be Unbroken',
    artist: 'Traditional Americana',
    genre: 'Country / Gospel',
    key: 'G Major',
    bpm: 102,
    capo: 0,
    updatedAt: 1700000100017,
    content:
      '[G]Will the circle be un[G7]broken\n[C]By and by, Lord, by and [G]by\n[G]There is a better home a-[Em]waiting\n[G]In the [D7]sky, Lord, in the [G]sky',
  },
  {
    id: 'pd-riverside',
    title: 'Down by the Riverside',
    artist: 'Traditional Gospel',
    genre: 'Gospel / Blues',
    key: 'G Major',
    bpm: 108,
    capo: 0,
    updatedAt: 1700000100018,
    content:
      '[G]Gonna lay down my heavy load\nDown by the riverside, [D7]down by the riverside\n[G]I am gonna study war no [C]more\n[G]Study war no [D7]more, study war no [G]more',
  },
  {
    id: 'pd-loch-lomond',
    title: 'Loch Lomond',
    artist: 'Traditional Scottish',
    genre: 'Celtic / Folk',
    key: 'G Major',
    bpm: 88,
    capo: 0,
    updatedAt: 1700000100019,
    content:
      '[G]Oh ye will take the [Em]high road and [C]I will take the [D]low road\n[G]And I will be in [Em]Scotland a-[C]fore [D]ye\n[G]But me and my [Em]true love will [C]never meet a[D]gain\n[G]On the bonnie, bonnie [C]banks of [D]Loch Lo[G]mond',
  },
  {
    id: 'pd-oh-susanna',
    title: 'Oh! Susanna',
    artist: 'Stephen Foster (1848)',
    genre: 'Folk / Campfire',
    key: 'C Major',
    bpm: 120,
    capo: 0,
    updatedAt: 1700000100020,
    content:
      '[C]I come from Alabama with my [G7]banjo on my knee\n[C]I am going to Louisi[G7]ana, my true love for to [C]see\n[F]Oh! Susanna, oh do not you [C]cry for [G7]me\n[C]For I come from Alabama with my [G7]banjo on my [C]knee',
  },
];

export interface ChordBookItem {
  id: string;
  rootPc: number;
  qualityId: string;
  voicingIdx: number;
  note?: string;
}

export interface ChordBookCollection {
  id: string;
  name: string;
  description: string;
  chords: ChordBookItem[];
}

export const STARTER_CHORD_COLLECTIONS: ChordBookCollection[] = [
  {
    id: 'cb-acoustic',
    name: 'Essential Open Acoustic',
    description: 'The core open guitar & piano shapes used in thousands of songs',
    chords: [
      { id: 'c1', rootPc: 7, qualityId: 'Major', voicingIdx: 0, note: 'Bright open G' },
      { id: 'c2', rootPc: 2, qualityId: 'Major', voicingIdx: 0, note: 'Crisp D triad' },
      { id: 'c3', rootPc: 4, qualityId: 'm7', voicingIdx: 0, note: 'Lush Em7' },
      { id: 'c4', rootPc: 0, qualityId: 'add9', voicingIdx: 0, note: 'Warm Cadd9' },
      { id: 'c5', rootPc: 9, qualityId: 'Minor', voicingIdx: 0, note: 'Classic Am' },
      { id: 'c6', rootPc: 5, qualityId: 'maj7', voicingIdx: 0, note: 'Easy Fmaj7' },
    ],
  },
  {
    id: 'cb-neosoul',
    name: 'Neo-Soul & R&B Colors',
    description: 'Lush 9th, 13th, and altered voicings for modern grooves',
    chords: [
      { id: 'n1', rootPc: 2, qualityId: 'm9', voicingIdx: 0, note: 'Smooth ii9' },
      { id: 'n2', rootPc: 7, qualityId: '13', voicingIdx: 0, note: 'Warm V13' },
      { id: 'n3', rootPc: 0, qualityId: 'maj9', voicingIdx: 0, note: 'Dreamy Imaj9' },
      { id: 'n4', rootPc: 9, qualityId: '7#9', voicingIdx: 0, note: 'Hendrix turnaround' },
    ],
  },
  {
    id: 'cb-jazz',
    name: 'Jazz ii–V–I Turnarounds',
    description: 'Essential jazz harmony shapes in C and F',
    chords: [
      { id: 'j1', rootPc: 2, qualityId: 'm7', voicingIdx: 0, note: 'ii7' },
      { id: 'j2', rootPc: 7, qualityId: '7', voicingIdx: 0, note: 'V7' },
      { id: 'j3', rootPc: 0, qualityId: 'maj7', voicingIdx: 0, note: 'Imaj7' },
      { id: 'j4', rootPc: 11, qualityId: 'm7b5', voicingIdx: 0, note: 'Half-dim iiø' },
      { id: 'j5', rootPc: 4, qualityId: '7b9', voicingIdx: 0, note: 'Altered V7b9' },
    ],
  },
  {
    id: 'cb-blues',
    name: 'Classic Blues Dominant Pack',
    description: '12-bar blues staples in A and E',
    chords: [
      { id: 'b1', rootPc: 9, qualityId: '7', voicingIdx: 0, note: 'I7 in A' },
      { id: 'b2', rootPc: 2, qualityId: '7', voicingIdx: 0, note: 'IV7 in A' },
      { id: 'b3', rootPc: 4, qualityId: '7', voicingIdx: 0, note: 'V7 in A' },
      { id: 'b4', rootPc: 4, qualityId: '7#9', voicingIdx: 0, note: 'Gritty blues turnaround' },
    ],
  },
];
