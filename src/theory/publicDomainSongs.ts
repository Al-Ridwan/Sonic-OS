import type { SongEntry } from '../storage/store';

export interface PublicDomainSong extends SongEntry {
  genre: string;
}

/**
 * 20 Classic Public-Domain Songs (Folk, Blues, Gospel, Traditional, Classical)
 * Full multi-verse & chorus arrangements, 100% legal to bundle offline in SONIC.OS
 * with inline [Chord] notation.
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
    content: `--- Verse 1 ---
[Am]There is a [C]house in [D]New Or[F]leans
[Am]They call the [C]Rising [E7]Sun
[Am]And it has been the [C]ruin of [D]many a poor [F]boy
[Am]And God, I [E7]know I am [Am]one

--- Verse 2 ---
[Am]My mother [C]was a [D]tailor [F]
[Am]She sewed my [C]new blue [E7]jeans
[Am]My father [C]was a [D]gamblin' [F]man
[Am]Down in [E7]New Or[Am]leans

--- Verse 3 ---
[Am]Now the only [C]thing a [D]gambler [F]needs
[Am]Is a suitcase [C]and a [E7]trunk
[Am]And the only [C]time he's [D]satis[F]fied
[Am]Is when he's [E7]on a [Am]drunk

--- Verse 4 ---
[Am]Oh mother, [C]tell your [D]chil[F]dren
[Am]Not to do what [C]I have [E7]done
[Am]Spend your lives in [C]sin and [D]mise[F]ry
[Am]In the House of the [E7]Rising [Am]Sun

--- Verse 5 ---
[Am]Well, I got one [C]foot on the [D]plat[F]form
[Am]The other [C]foot on the [E7]train
[Am]I'm goin' [C]back to [D]New Or[F]leans
[Am]To wear that [E7]ball and [Am]chain

--- Verse 6 ---
[Am]Well, there is a [C]house in [D]New Or[F]leans
[Am]They call the [C]Rising [E7]Sun
[Am]And it has been the [C]ruin of [D]many a poor [F]boy
[Am]And God, I [E7]know I am [Am]one`,
  },
  {
    id: 'pd-amazing-grace',
    title: 'Amazing Grace',
    artist: 'John Newton (1779)',
    genre: 'Gospel / Folk',
    key: 'G Major',
    bpm: 74,
    capo: 0,
    updatedAt: 1700000100002,
    content: `--- Verse 1 ---
[G]Amazing [G7]grace, how [C]sweet the [G]sound
That saved a wretch like [D7]me
[G]I once was [G7]lost, but [C]now am [G]found
Was [Em]blind, but [D7]now I [G]see

--- Verse 2 ---
[G]'Twas grace that [G7]taught my [C]heart to [G]fear
And grace my fears re[D7]lieved
[G]How precious [G7]did that [C]grace ap[G]pear
The [Em]hour I [D7]first be[G]lieved

--- Verse 3 ---
[G]Through many [G7]dangers, [C]toils and [G]snares
I have already [D7]come
[G]'Tis grace hath [G7]brought me [C]safe thus [G]far
And [Em]grace will [D7]lead me [G]home

--- Verse 4 ---
[G]The Lord has [G7]promised [C]good to [G]me
His word my hope se[D7]cures
[G]He will my [G7]shield and [C]portion [G]be
As [Em]long as [D7]life en[G]dures

--- Verse 5 ---
[G]When we've been [G7]there ten [C]thousand [G]years
Bright shining as the [D7]sun
[G]We've no less [G7]days to [C]sing God's [G]praise
Than [Em]when we'd [D7]first be[G]gun`,
  },
  {
    id: 'pd-greensleeves',
    title: 'Greensleeves',
    artist: 'Traditional English (1580)',
    genre: 'Classical / Folk',
    key: 'A Minor',
    bpm: 86,
    capo: 0,
    updatedAt: 1700000100003,
    content: `--- Verse 1 ---
[Am]Alas, my [G]love, you [F]do me [E7]wrong
[Am]To cast me [C]off dis[G]courteously
[Am]For I have [G]loved you [F]well and [E7]long
[Am]Delighting [E7]in your [Am]company

--- Chorus ---
[C]Greensleeves was [G]all my joy
[Am]Greensleeves was [E7]my delight
[C]Greensleeves was my [G]heart of gold
[Am]And who but my [E7]lady [Am]Greensleeves

--- Verse 2 ---
[Am]Your vows you've [G]broken, [F]like my [E7]heart
[Am]Oh, why did [C]you so en[G]rapture me?
[Am]Now I re[G]main in a [F]world a[E7]part
[Am]But my heart re[E7]mains in cap[Am]tivity

--- Chorus ---
[C]Greensleeves was [G]all my joy
[Am]Greensleeves was [E7]my delight
[C]Greensleeves was my [G]heart of gold
[Am]And who but my [E7]lady [Am]Greensleeves

--- Verse 3 ---
[Am]I have been [G]ready [F]at your [E7]hand
[Am]To grant what[C]ever you [G]would crave
[Am]I have both [G]waged [F]life and [E7]land
[Am]Your love and [E7]good will for to [Am]have

--- Verse 4 ---
[Am]Greensleeves, now [G]farewell, [F]adieu [E7]
[Am]To God I [C]pray to [G]prosper thee
[Am]For I am [G]still thy [F]lover [E7]true
[Am]Come once a[E7]gain and [Am]love me`,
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
    content: `--- Verse 1 ---
[Am]Are you going to [G]Scarborough [Am]Fair?
[C]Parsley, [Am]sage, rose[C]mary and [D]thyme
[Am]Remember [C]me to [G]one who lives [Am]there
[Am]She once [G]was a true love of [Am]mine

--- Verse 2 ---
[Am]Tell her to make me a [G]cambric [Am]shirt
[C]Parsley, [Am]sage, rose[C]mary and [D]thyme
[Am]Without no [C]seams nor [G]needle [Am]work
[Am]Then she'll [G]be a true love of [Am]mine

--- Verse 3 ---
[Am]Tell her to find me an [G]acre of [Am]land
[C]Parsley, [Am]sage, rose[C]mary and [D]thyme
[Am]Between the [C]salt water [G]and the sea [Am]strands
[Am]Then she'll [G]be a true love of [Am]mine

--- Verse 4 ---
[Am]Tell her to reap it with a [G]sickle of [Am]leather
[C]Parsley, [Am]sage, rose[C]mary and [D]thyme
[Am]And gather [C]it all in a [G]bunch of [Am]heather
[Am]Then she'll [G]be a true love of [Am]mine

--- Verse 5 ---
[Am]Are you going to [G]Scarborough [Am]Fair?
[C]Parsley, [Am]sage, rose[C]mary and [D]thyme
[Am]Remember [C]me to [G]one who lives [Am]there
[Am]She once [G]was a true love of [Am]mine`,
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
    content: `--- Verse 1 ---
[Am]I went down to [E7]St. James In[Am]firmary
[Dm]Saw my baby [Am]there
[Am]Stretched out on a [F7]long white [E7]table
[Am]So sweet, so [E7]cold, so [Am]fair

--- Verse 2 ---
[Am]Let her go, let her [E7]go, God [Am]bless her
[Dm]Wherever she may [Am]be
[Am]She can look this [F7]wide world [E7]over
[Am]She'll never find a [E7]sweet man like [Am]me

--- Verse 3 ---
[Am]When I die, [E7]bury me in my [Am]straight-lace shoes
[Dm]Box-back coat and a [Am]Stetson hat
[Am]Put a twenty-dollar [F7]gold piece on my [E7]watch chain
[Am]So the boys'll know I [E7]died standing [Am]pat

--- Verse 4 ---
[Am]Give me six [E7]crap-shooting [Am]pallbearers
[Dm]Chorus girl to sing me a [Am]song
[Am]Put a red-hot [F7]jazz band at the [E7]top of my head
[Am]To raise Hallelujah as we [E7]go a[Am]long

--- Verse 5 ---
[Am]Now that's the [E7]end of my [Am]story
[Dm]Let's have another [Am]round of booze
[Am]And if anyone should [F7]ask you, [E7]tell 'em
[Am]I've got the St. James In[E7]firmary [Am]Blues`,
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
    content: `--- Verse 1 ---
[Dm]I am a poor wayfaring stranger
[Gm]Traveling through this world of [Dm]woe
[Dm]Yet there is no sickness, toil nor danger
[Bb]In that bright [A7]land to which I [Dm]go

--- Chorus 1 ---
[Bb]I'm going there to see my [F]father
[Bb]I'm going there no more to [A7]roam
[Dm]I'm only going over [Gm]Jordan
[Bb]I'm only [A7]going over [Dm]home

--- Verse 2 ---
[Dm]I know dark clouds will gather 'round me
[Gm]I know my way is rough and [Dm]steep
[Dm]Yet golden fields lie just before me
[Bb]Where God's re[A7]deemed shall ever [Dm]sleep

--- Chorus 2 ---
[Bb]I'm going there to see my [F]mother
[Bb]She said she'd meet me when I [A7]come
[Dm]I'm only going over [Gm]Jordan
[Bb]I'm only [A7]going over [Dm]home

--- Verse 3 ---
[Dm]I'll soon be free of every trial
[Gm]My body sleep in the church[Dm]yard
[Dm]I'll drop the cross of self-denial
[Bb]And enter [A7]on my great re[Dm]ward

--- Chorus 3 ---
[Bb]I'm going there to see my [F]Savior
[Bb]To sing His praise forever[A7]more
[Dm]I'm only going over [Gm]Jordan
[Bb]I'm only [A7]going over [Dm]home`,
  },
  {
    id: 'pd-danny-boy',
    title: 'Danny Boy (Londonderry Air)',
    artist: 'Frederic Weatherly (1913)',
    genre: 'Celtic / Ballad',
    key: 'G Major',
    bpm: 68,
    capo: 0,
    updatedAt: 1700000100007,
    content: `--- Verse 1 ---
[G]Oh Danny [G7]boy, the pipes, the pipes are [C]calling
[G]From glen to [Em]glen, and down the mountain [D7]side
[G]The summer's [G7]gone, and all the roses [C]falling
[G]It's you, it's [D7]you must go and I must [G]bide

--- Refrain 1 ---
[G]But come ye [C]back when summer's in the [G]meadow
[Em]Or when the [C]valley's hushed and white with [D7]snow
[G]It's I'll be [C]here in sunshine or in [G]shadow
[Em]Oh Danny [G]boy, oh [D7]Danny boy, I love you [G]so

--- Verse 2 ---
[G]But when ye [G7]come, and all the flowers are [C]dying
[G]If I am [Em]dead, as dead I well may [D7]be
[G]Ye'll come and [G7]find the place where I am [C]lying
[G]And kneel and [D7]say an Ave there for [G]me

--- Refrain 2 ---
[G]And I shall [C]hear, though soft you tread a[G]bove me
[Em]And all my [C]grave will warmer, sweeter [D7]be
[G]For you will [C]bend and tell me that you [G]love me
[Em]And I shall [G]sleep in [D7]peace until you come to [G]me`,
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
    content: `--- Verse 1 ---
[G]As I was going over the [Em]far famed Kerry mountains
[C]I met with Captain Farrell and his [G]money he was counting
[G]I first produced my pistol and I [Em]then produced my rapier
[C]Saying "Stand and deliver, for [G]you are a bold deceiver"

--- Chorus ---
[D]Musha ring dum-a do dum-a da
[G]Whack for my daddy-o, [C]whack for my daddy-o
[G]There's whiskey [D]in the [G]jar

--- Verse 2 ---
[G]I counted out his money and it [Em]made a pretty penny
[C]I put it in my pocket and I [G]took it home to Jenny
[G]She sighed and she swore that she [Em]never would deceive me
[C]But the devil take the women for they [G]never can be easy

--- Chorus ---
[D]Musha ring dum-a do dum-a da
[G]Whack for my daddy-o, [C]whack for my daddy-o
[G]There's whiskey [D]in the [G]jar

--- Verse 3 ---
[G]I went into my chamber all [Em]for to take a slumber
[C]I dreamt of gold and jewels and for [G]sure it was no wonder
[G]But Jenny drew my charges and she [Em]filled them up with water
[C]Then sent for Captain Farrell to be [G]ready for the slaughter

--- Chorus ---
[D]Musha ring dum-a do dum-a da
[G]Whack for my daddy-o, [C]whack for my daddy-o
[G]There's whiskey [D]in the [G]jar

--- Verse 4 ---
[G]Now some men take delight in the [Em]fishing and the bowling
[C]And others take delight in the [G]carriages a-rolling
[G]But I take delight in the [Em]juice of the barley
[C]And courting pretty fair maids in the [G]morning bright and early

--- Chorus ---
[D]Musha ring dum-a do dum-a da
[G]Whack for my daddy-o, [C]whack for my daddy-o
[G]There's whiskey [D]in the [G]jar`,
  },
  {
    id: 'pd-auld-lang',
    title: 'Auld Lang Syne',
    artist: 'Robert Burns (1788)',
    genre: 'Folk / Classic',
    key: 'F Major',
    bpm: 84,
    capo: 0,
    updatedAt: 1700000100009,
    content: `--- Verse 1 ---
[F]Should auld ac[C7]quaintance be forgot
[Dm]And never brought to [Bb]mind?
[F]Should auld ac[C7]quaintance be forgot
[Dm]And [Bb]days of [C7]auld lang [F]syne?

--- Chorus ---
[F]For auld lang [C7]syne, my dear
[Dm]For auld lang [Bb]syne
[F]We'll tak a [C7]cup o' kindness yet
[Dm]For [Bb]auld [C7]lang [F]syne

--- Verse 2 ---
[F]We twa hae [C7]run about the braes
[Dm]And pou'd the gowans [Bb]fine
[F]But we've wandered [C7]mony a weary fit
[Dm]Sin' [Bb]auld [C7]lang [F]syne

--- Chorus ---
[F]For auld lang [C7]syne, my dear
[Dm]For auld lang [Bb]syne
[F]We'll tak a [C7]cup o' kindness yet
[Dm]For [Bb]auld [C7]lang [F]syne

--- Verse 3 ---
[F]And there's a [C7]hand, my trusty fiere
[Dm]And gie's a hand o' [Bb]thine
[F]And we'll tak a [C7]right gude-willie waught
[Dm]For [Bb]auld [C7]lang [F]syne`,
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
    content: `--- Verse 1 ---
[C]Love, oh [G7]love, oh careless [C]love [C7]
[F]Love, oh love, oh careless [C]love
[C]Love, oh [E7]love, oh [Am]careless [F]love
[C]See what [G7]careless love has [C]done

--- Verse 2 ---
[C]Once I [G7]wore my apron [C]low [C7]
[F]Once I wore my apron [C]low
[C]Once I [E7]wore my [Am]apron [F]low
[C]You'd follow [G7]me through rain and [C]snow

--- Verse 3 ---
[C]Now I [G7]wear my apron [C]high [C7]
[F]Now I wear my apron [C]high
[C]Now I [E7]wear my [Am]apron [F]high
[C]You pass my [G7]door and never [C]sigh

--- Verse 4 ---
[C]I cried last [G7]night and the night be[C]fore [C7]
[F]I cried last night and the night be[C]fore
[C]Gonna cry to[E7]night and [Am]cry no [F]more
[C]See what [G7]careless love has [C]done`,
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
    content: `--- Verse 1 ---
[D]Well you wake up in the [G]morning
[D]You hear the work bell [A7]ring
[D]And they march you to the [G]table
[D]To see the same old [A7]thing [D]

--- Chorus ---
[D]Let the Midnight [G]Special
[D]Shine a light on [A7]me
[D]Let the Midnight [G]Special
[D]Shine an ever-loving [A7]light on [D]me

--- Verse 2 ---
[D]Yonder come Miss [G]Rosie
[D]How in the world do you [A7]know?
[D]By the way she wears her [G]apron
[D]And the clothes she [A7]wore [D]

--- Chorus ---
[D]Let the Midnight [G]Special
[D]Shine a light on [A7]me
[D]Let the Midnight [G]Special
[D]Shine an ever-loving [A7]light on [D]me

--- Verse 3 ---
[D]If you're ever in [G]Houston
[D]Well, you better do [A7]right
[D]You better not [G]gamble
[D]And you better not [A7]fight [D]

--- Chorus ---
[D]Let the Midnight [G]Special
[D]Shine a light on [A7]me
[D]Let the Midnight [G]Special
[D]Shine an ever-loving [A7]light on [D]me`,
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
    content: `--- Verse 1 ---
[C]Oh Shenan[F]doah, I [C]long to [Am]hear you
[Dm]Away, you [G7]rolling [C]river
[C]Oh Shenan[F]doah, I [C]long to [Am]see you
[F]Away, I am [G7]bound away across the wide Mis[C]souri

--- Verse 2 ---
[C]Oh Shenan[F]doah, I [C]love your [Am]daughter
[Dm]Away, you [G7]rolling [C]river
[C]For her I [F]crossed your [C]rolling [Am]water
[F]Away, I am [G7]bound away across the wide Mis[C]souri

--- Verse 3 ---
[C]'Tis seven [F]long years [C]since last I [Am]saw thee
[Dm]Away, you [G7]rolling [C]river
[C]'Tis seven [F]long years [C]since last I [Am]held thee
[F]Away, I am [G7]bound away across the wide Mis[C]souri

--- Verse 4 ---
[C]Farewell, my [F]love, I [C]must be [Am]leaving
[Dm]Away, you [G7]rolling [C]river
[C]I'll come a[F]gain, so [C]cease your [Am]grieving
[F]Away, I am [G7]bound away across the wide Mis[C]souri`,
  },
  {
    id: 'pd-swing-low',
    title: 'Swing Low, Sweet Chariot',
    artist: 'Wallis Willis (c. 1865)',
    genre: 'Gospel',
    key: 'D Major',
    bpm: 76,
    capo: 0,
    updatedAt: 1700000100013,
    content: `--- Chorus ---
[D]Swing low, sweet [G]chari[D]ot
Coming for to carry me [A7]home
[D]Swing low, sweet [G]chari[D]ot
Coming for to [A7]carry me [D]home

--- Verse 1 ---
[D]I looked over [G]Jordan and [D]what did I see
Coming for to carry me [A7]home
[D]A band of [G]angels [D]coming after me
Coming for to [A7]carry me [D]home

--- Chorus ---
[D]Swing low, sweet [G]chari[D]ot
Coming for to carry me [A7]home
[D]Swing low, sweet [G]chari[D]ot
Coming for to [A7]carry me [D]home

--- Verse 2 ---
[D]If you get [G]there be[D]fore I do
Coming for to carry me [A7]home
[D]Tell all my [G]friends I'm [D]coming too
Coming for to [A7]carry me [D]home

--- Verse 3 ---
[D]I'm sometimes [G]up and [D]sometimes down
Coming for to carry me [A7]home
[D]But still my [G]soul feels [D]heavenly bound
Coming for to [A7]carry me [D]home`,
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
    content: `--- Verse 1 ---
[G]From this valley they say you are [D7]going
[G]We will miss your bright eyes and sweet [C]smile
[C]For they say you are taking the [G]sunshine
[D7]That has brightened our pathway a[G]while

--- Chorus ---
[G]Come and sit by my side if you [D7]love me
[G]Do not hasten to bid me a[C]dieu
[C]Just remember the Red River [G]Valley
[D7]And the cowboy who loved you so [G]true

--- Verse 2 ---
[G]I've been thinking a long time, my [D7]darling
[G]Of the sweet words you never would [C]say
[C]Now, alas, must my fond hopes all [G]vanish?
[D7]For they say you are going a[G]way

--- Chorus ---
[G]Come and sit by my side if you [D7]love me
[G]Do not hasten to bid me a[C]dieu
[C]Just remember the Red River [G]Valley
[D7]And the cowboy who loved you so [G]true

--- Verse 3 ---
[G]Do you think of the valley you're [D7]leaving?
[G]Oh how lonely, how sad it will [C]be
[C]Oh think of the fond heart you're [G]breaking
[D7]And the grief you are causing to [G]me`,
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
    content: `--- Verse 1 ---
[G]I've been a wild rover for many a [C]year
[G]And I spent all my [D7]money on whiskey and [G]beer
[G]Now I'm returning with gold in great [C]store
[G]And I never will [D7]play the wild rover no [G]more

--- Chorus ---
[D7]And it's no, nay, never
[G]No, nay, never no [C]more
[G]Will I play the wild [C]rover, [D7]no never no [G]more

--- Verse 2 ---
[G]I went to an ale-house I used to fre[C]quent
[G]And I told the land[D7]lady my money was [G]spent
[G]I asked her for credit, she answered me [C]"Nay!
[G]Such a custom as [D7]yours I could have any [G]day"

--- Chorus ---
[D7]And it's no, nay, never
[G]No, nay, never no [C]more
[G]Will I play the wild [C]rover, [D7]no never no [G]more

--- Verse 3 ---
[G]I drew from my pocket ten sovereigns [C]bright
[G]And the landlady's [D7]eyes opened wide with de[G]light
[G]She said "I have whiskeys and wines of the [C]best
[G]And the words that I [D7]told you were only in [G]jest"

--- Verse 4 ---
[G]I'll go home to my parents, confess what I've [C]done
[G]And I'll ask them to [D7]pardon their prodigal [G]son
[G]And if they caress me as oft times be[C]fore
[G]I never will [D7]play the wild rover no [G]more

--- Chorus ---
[D7]And it's no, nay, never
[G]No, nay, never no [C]more
[G]Will I play the wild [C]rover, [D7]no never no [G]more`,
  },
  {
    id: 'pd-aura-lee',
    title: 'Aura Lee',
    artist: 'W. W. Fosdick & George Poulton (1861)',
    genre: 'Ballad / Classic',
    key: 'C Major',
    bpm: 76,
    capo: 0,
    updatedAt: 1700000100016,
    content: `--- Verse 1 ---
[C]As the [D7]blackbird in the [G7]spring
[G7]'Neath the willow [C]tree
[C]Sat and [D7]piped, I heard him [G7]sing
[G7]Singing Aura [C]Lee

--- Chorus ---
[C]Aura [E7]Lee, [Am]Aura [C7]Lee
[F]Maid of golden [C]hair
[C]Sunshine [A7]came a[D7]long with [G7]thee
[G7]And swallows in the [C]air

--- Verse 2 ---
[C]In her [D7]blush the rose was [G7]born
[G7]Music when she [C]spoke
[C]In her [D7]azure eye the [G7]morn
[G7]Sparkling seemed to [C]wake

--- Chorus ---
[C]Aura [E7]Lee, [Am]Aura [C7]Lee
[F]Maid of golden [C]hair
[C]Sunshine [A7]came a[D7]long with [G7]thee
[G7]And swallows in the [C]air

--- Verse 3 ---
[C]Aura [D7]Lee, the bird may [G7]flee
[G7]The willow's golden [C]hair
[C]Swing through [D7]winter fitful[G7]ly
[G7]On the stormy [C]air`,
  },
  {
    id: 'pd-circle-unbroken',
    title: 'Will the Circle Be Unbroken',
    artist: 'Ada R. Habershon (1907)',
    genre: 'Country / Gospel',
    key: 'G Major',
    bpm: 102,
    capo: 0,
    updatedAt: 1700000100017,
    content: `--- Chorus ---
[G]Will the circle be un[G7]broken
[C]By and by, Lord, by and [G]by?
[G]There's a better home a-[Em]waiting
[G]In the [D7]sky, Lord, in the [G]sky

--- Verse 1 ---
[G]I was standing by my [G7]window
[C]On one cold and cloudy [G]day
[G]When I saw the hearse come [Em]rolling
[G]For to [D7]carry my mother a[G]way

--- Chorus ---
[G]Will the circle be un[G7]broken
[C]By and by, Lord, by and [G]by?
[G]There's a better home a-[Em]waiting
[G]In the [D7]sky, Lord, in the [G]sky

--- Verse 2 ---
[G]Lord, I told the under[G7]taker
[C]Undertaker, please drive [G]slow
[G]For this body you are [Em]hauling
[G]Lord, I [D7]hate to see her [G]go

--- Verse 3 ---
[G]I went back home, Lord, my [G7]home was lonesome
[C]Missed my mother, she was [G]gone
[G]All my brothers, sisters [Em]crying
[G]What a [D7]home so sad and [G]lone

--- Chorus ---
[G]Will the circle be un[G7]broken
[C]By and by, Lord, by and [G]by?
[G]There's a better home a-[Em]waiting
[G]In the [D7]sky, Lord, in the [G]sky`,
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
    content: `--- Verse 1 ---
[G]Gonna lay down my sword and shield
Down by the riverside, [D7]down by the riverside, [G]down by the riverside
[G]Gonna lay down my sword and shield
Down by the [D7]riverside, gonna study war no [G]more

--- Chorus ---
[G]I ain't gonna study war no [C]more
[G]Study war no [D7]more, study war no [G]more
[G]I ain't gonna study war no [C]more
[G]Study war no [D7]more, study war no [G]more

--- Verse 2 ---
[G]Gonna lay down my heavy load
Down by the riverside, [D7]down by the riverside, [G]down by the riverside
[G]Gonna lay down my heavy load
Down by the [D7]riverside, gonna study war no [G]more

--- Chorus ---
[G]I ain't gonna study war no [C]more
[G]Study war no [D7]more, study war no [G]more
[G]I ain't gonna study war no [C]more
[G]Study war no [D7]more, study war no [G]more

--- Verse 3 ---
[G]Gonna put on my long white robe
Down by the riverside, [D7]down by the riverside, [G]down by the riverside
[G]Gonna put on my starry crown
Down by the [D7]riverside, gonna study war no [G]more`,
  },
  {
    id: 'pd-loch-lomond',
    title: 'Loch Lomond',
    artist: 'Traditional Scottish (1841)',
    genre: 'Celtic / Folk',
    key: 'G Major',
    bpm: 88,
    capo: 0,
    updatedAt: 1700000100019,
    content: `--- Verse 1 ---
[G]By yon bonnie [Em]banks and by [C]yon bonnie [D]braes
[G]Where the sun shines [Em]bright on Loch [C]Lo[D]mond
[G]Where me and my [Em]true love were [C]ever wont to [D]gae
[G]On the bonnie, bonnie [C]banks of [D]Loch Lo[G]mond

--- Chorus ---
[G]Oh ye'll tak the [Em]high road and [C]I'll tak the [D]low road
[G]And I'll be in [Em]Scotland a-[C]fore [D]ye
[G]But me and my [Em]true love will [C]never meet a[D]gain
[G]On the bonnie, bonnie [C]banks of [D]Loch Lo[G]mond

--- Verse 2 ---
[G]'Twas there that we [Em]parted in [C]yon shady [D]glen
[G]On the steep, steep [Em]side o' Ben [C]Lo[D]mond
[G]Where in purple [Em]hue the [C]Hieland hills we [D]view
[G]And the moon coming [C]out in the [D]gloam[G]ing

--- Chorus ---
[G]Oh ye'll tak the [Em]high road and [C]I'll tak the [D]low road
[G]And I'll be in [Em]Scotland a-[C]fore [D]ye
[G]But me and my [Em]true love will [C]never meet a[D]gain
[G]On the bonnie, bonnie [C]banks of [D]Loch Lo[G]mond

--- Verse 3 ---
[G]The wee birdies [Em]sing and the [C]wild flowers [D]spring
[G]And in sunshine the [Em]waters are [C]sleep[D]ing
[G]But the broken [Em]heart it [C]kens nae second [D]spring
[G]Though the waeful may [C]cease frae their [D]greet[G]ing`,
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
    content: `--- Verse 1 ---
[C]I come from Alabama with my [G7]banjo on my knee
[C]I'm going to Louisi[G7]ana, my true love for to [C]see
[C]It rained all night the day I left, the [G7]weather it was dry
[C]The sun so hot I froze to death, Su[G7]sanna, don't you [C]cry

--- Chorus ---
[F]Oh! Susanna, oh [C]don't you cry for [G7]me
[C]For I come from Alabama with my [G7]banjo on my [C]knee

--- Verse 2 ---
[C]I had a dream the other night when [G7]everything was still
[C]I thought I saw Su[G7]sanna a-coming down the [C]hill
[C]The buckwheat cake was in her mouth, the [G7]tear was in her eye
[C]Says I, "I'm coming from the South, Su[G7]sanna, don't you [C]cry"

--- Chorus ---
[F]Oh! Susanna, oh [C]don't you cry for [G7]me
[C]For I come from Alabama with my [G7]banjo on my [C]knee

--- Verse 3 ---
[C]I soon will be in New Orleans and [G7]then I'll look all 'round
[C]And when I find Su[G7]sanna, I'll fall upon the [C]ground
[C]But if I do not find her, this [G7]man will surely die
[C]And when I'm dead and buried, Su[G7]sanna, don't you [C]cry

--- Chorus ---
[F]Oh! Susanna, oh [C]don't you cry for [G7]me
[C]For I come from Alabama with my [G7]banjo on my [C]knee`,
  },
  {
    id: 'pd-saints',
    title: 'When the Saints Go Marching In',
    artist: 'Traditional New Orleans Jazz',
    genre: 'Jazz / Gospel',
    key: 'C Major',
    bpm: 118,
    capo: 0,
    updatedAt: 1700000100021,
    content: `--- Verse 1 ---
[C]Oh when the saints go marching in
Oh when the saints go marching [G7]in
Oh Lord, I [C]want to be in that [F]number
When the [C]saints go [G7]marching [C]in

--- Verse 2 ---
[C]And when the sun begins to shine
And when the sun begins to [G7]shine
Oh Lord, I [C]want to be in that [F]number
When the [C]sun begins [G7]to [C]shine

--- Verse 3 ---
[C]Oh when the trumpet sounds its call
Oh when the trumpet sounds its [G7]call
Oh Lord, I [C]want to be in that [F]number
When the [C]saints go [G7]marching [C]in`,
  },
  {
    id: 'pd-bella-ciao',
    title: 'Bella Ciao',
    artist: 'Traditional Italian Folk',
    genre: 'Folk / Anthem',
    key: 'A Minor',
    bpm: 118,
    capo: 0,
    updatedAt: 1700000100022,
    content: `--- Verse 1 ---
[Am]Una mattina mi son svegliato
O bella ciao, bella ciao, bella ciao ciao ciao
Una mat[Dm]tina mi son sve[Am]gliato
E ho tro[E7]vato l'inva[Am]sor

--- Verse 2 ---
[Am]O partigiano portami via
O bella ciao, bella ciao, bella ciao ciao ciao
O parti[Dm]giano portami [Am]via
Ché mi [E7]sento di mo[Am]rir

--- Verse 3 ---
[Am]E se io muoio da partigiano
O bella ciao, bella ciao, bella ciao ciao ciao
E se io [Dm]muoio da parti[Am]giano
Tu mi [E7]devi seppel[Am]lir`,
  },
  {
    id: 'pd-la-bamba',
    title: 'La Bamba',
    artist: 'Traditional Mexican Folk',
    genre: 'Latin / Rock & Roll',
    key: 'C Major',
    bpm: 136,
    capo: 0,
    updatedAt: 1700000100023,
    content: `--- Verse 1 ---
[C]Para bai[F]lar la [G]Bamba
[C]Para bai[F]lar la [G]Bamba se nece[C]sita
Una [F]poca de [G]gracia
[C]Una [F]poca de [G]gracia pa' mi pa' [C]ti
Ay ar[F]riba y ar[G]riba

--- Chorus ---
[C]Ay ar[F]riba y ar[G]riba, por ti se[C]ré
Por ti se[F]ré, por ti se[G]ré
[C]Yo no [F]soy mari[G]nero
[C]Yo no [F]soy mari[G]nero, soy capi[C]tán
Soy capi[F]tán, soy capi[G]tán

--- Verse 2 ---
[C]Bamba, [F]Bamba [G]
[C]Bamba, [F]Bamba [G]
[C]Bamba, [F]Bamba [G]
[C]Para bai[F]lar la [G]Bamba se nece[C]sita`,
  },
  {
    id: 'pd-silent-night',
    title: 'Silent Night',
    artist: 'Franz Xaver Gruber (1818)',
    genre: 'Holiday / Classic',
    key: 'C Major',
    bpm: 72,
    capo: 0,
    updatedAt: 1700000100024,
    content: `--- Verse 1 ---
[C]Silent night, holy night
[G7]All is calm, [C]all is bright
[F]Round yon virgin [C]mother and child
[F]Holy infant so [C]tender and mild
[G7]Sleep in heavenly [C]peace
[C]Sleep in [G7]heavenly [C]peace

--- Verse 2 ---
[C]Silent night, holy night
[G7]Shepherds quake [C]at the sight
[F]Glories stream from [C]heaven afar
[F]Heavenly hosts sing [C]Alleluia
[G7]Christ the Savior is [C]born
[C]Christ the [G7]Savior is [C]born

--- Verse 3 ---
[C]Silent night, holy night
[G7]Son of God, [C]love's pure light
[F]Radiant beams from [C]Thy holy face
[F]With the dawn of re[C]deeming grace
[G7]Jesus, Lord, at Thy [C]birth
[C]Jesus, [G7]Lord, at Thy [C]birth`,
  },
  {
    id: 'pd-jingle-bells',
    title: 'Jingle Bells',
    artist: 'James Lord Pierpont (1857)',
    genre: 'Holiday / Campfire',
    key: 'G Major',
    bpm: 118,
    capo: 0,
    updatedAt: 1700000100025,
    content: `--- Verse 1 ---
[G]Dashing through the snow in a one-horse open [C]sleigh
[D7]O'er the fields we go, laughing all the [G]way
[G]Bells on bobtail ring, making spirits [C]bright
What [D7]fun it is to ride and sing a sleighing song to[G]night!

--- Chorus ---
[G]Jingle bells, jingle bells, jingle all the way
[C]Oh what fun it [G]is to ride in a [A7]one-horse open [D7]sleigh, hey!
[G]Jingle bells, jingle bells, jingle all the way
[C]Oh what fun it [G]is to ride in a [D7]one-horse open [G]sleigh

--- Verse 2 ---
[G]A day or two ago I thought I'd take a [C]ride
And [D7]soon Miss Fanny Bright was seated by my [G]side
The [G]horse was lean and lank, misfortune seemed his [C]lot
He [D7]got into a drifted bank and then we got up[G]sot`,
  },
  {
    id: 'pd-merry-christmas',
    title: 'We Wish You a Merry Christmas',
    artist: 'Traditional English Carol',
    genre: 'Holiday / Classic',
    key: 'G Major',
    bpm: 114,
    capo: 0,
    updatedAt: 1700000100026,
    content: `--- Chorus ---
We [G]wish you a Merry [C]Christmas
We [A7]wish you a Merry [D]Christmas
We [B7]wish you a Merry [Em]Christmas
And a [C]Happy [D7]New [G]Year

--- Verse 1 ---
Good [G]tidings we [D]bring to [Em]you and your [D]kin
Good [G]tidings for [D]Christmas and a [C]Happy [D7]New [G]Year

--- Verse 2 ---
Oh [G]bring us some figgy [C]pudding
Oh [A7]bring us some figgy [D]pudding
Oh [B7]bring us some figgy [Em]pudding
And [C]bring it [D7]right [G]here`,
  },
  {
    id: 'pd-joy-to-world',
    title: 'Joy to the World',
    artist: 'Isaac Watts & Lowell Mason',
    genre: 'Holiday / Gospel',
    key: 'D Major',
    bpm: 108,
    capo: 0,
    updatedAt: 1700000100027,
    content: `--- Verse 1 ---
[D]Joy to the world, the [A7]Lord is [D]come
Let [G]earth re[A7]ceive her [D]King
Let every heart prepare Him room
And heaven and nature sing
And [A7]heaven and nature sing
And [D]heaven, and [G]heaven, and [D]na[A7]ture [D]sing

--- Verse 2 ---
[D]Joy to the earth, the [A7]Savior [D]reigns
Let [G]men their [A7]songs em[D]ploy
While fields and floods, rocks, hills and plains
Repeat the sounding joy
Re[A7]peat the sounding joy
Re[D]peat, re[G]peat the [D]sound[A7]ing [D]joy`,
  },
  {
    id: 'pd-ball-game',
    title: 'Take Me Out to the Ball Game',
    artist: 'Jack Norworth & Albert Von Tilzer (1908)',
    genre: 'American Classic',
    key: 'C Major',
    bpm: 120,
    capo: 0,
    updatedAt: 1700000100028,
    content: `--- Chorus ---
[C]Take me out to the ball game
[G7]Take me out with the [C]crowd
[A7]Buy me some peanuts and [Dm]Cracker Jack
[D7]I don't care if I [G7]never get back
Let me [C]root, root, root for the home team
If they [F]don't win it's a [Dm]shame
For it's [C]one, two, [A7]three strikes you're [Dm]out
At the [G7]old ball [C]game!`,
  },
  {
    id: 'pd-cielito-lindo',
    title: 'Cielito Lindo',
    artist: 'Quirino Mendoza y Cortés (1882)',
    genre: 'Latin / Folk Classic',
    key: 'C Major',
    bpm: 112,
    capo: 0,
    updatedAt: 1700000100029,
    content: `--- Verse 1 ---
[C]De la Sierra Morena, Cielito [G7]Lindo, vienen bajando
Un par de ojitos negros, Cielito [C]Lindo, de contrabando

--- Chorus ---
[C7]Ay, ay, ay, [F]ay!
[G7]Canta y no [C]llores
Porque can[A7]tando se a[Dm]legran
Cielito [G7]Lindo, los cora[C]zones

--- Verse 2 ---
[C]Ese lunar que tienes, Cielito [G7]Lindo, junto a la boca
No se lo des a nadie, Cielito [C]Lindo, que a mí me toca`,
  },
  {
    id: 'pd-happy-birthday',
    title: 'Happy Birthday to You',
    artist: 'Patty & Mildred Hill (1893)',
    genre: 'Classic / Celebration',
    key: 'G Major',
    bpm: 100,
    capo: 0,
    updatedAt: 1700000100030,
    content: `--- Verse 1 ---
Happy [G]birthday to [D7]you
Happy birthday to [G]you
Happy [G7]birthday, dear [C]friend
Happy [G]birthday [D7]to [G]you!`,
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
