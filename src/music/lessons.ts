import type { DrillCfg } from './questions';
import type { RhythmCfg } from './rhythm';
import { parsePitch } from './theory';
import { parseCell } from './rhythm';
import type { Score, SMeasure, SNote } from './score';
import { ROADMAPS, SYMBOLS } from './symbols';

export interface Card { title: string; body: string; score?: Score; play?: number[]; chord?: boolean; rhythm?: { meter: RhythmCfg['meter']; cells: string[] } }
export interface Lesson { id: string; title: string; blurb: string; cards: Card[]; quiz: DrillCfg; practice?: { label: string; href: string } }
export interface Unit { id: string; title: string; lessons: Lesson[] }

const cfg = (types: DrillCfg['types'], x: Partial<DrillCfg> = {}): DrillCfg => ({ types, clefs: ['treble'], range: 'staff', key: 0, shape: 'single', adaptive: true, ...x });
const ns = (s: string, dur: SNote['dur'] = 'q'): SNote[] => s.split(' ').map((k) => ({ keys: [parsePitch(k)], dur }));
const one = (clef: Score['clef'], notes: SNote[], x: Partial<Score> = {}, m: Partial<SMeasure> = {}): Score => ({ clef, measures: [{ notes, ...m }], ...x });
const rh = (meter: RhythmCfg['meter'], ...cells: string[]): Pick<Card, 'score' | 'rhythm'> => ({
  score: { clef: 'rhythm', time: meter, measures: [{ notes: cells.flatMap((c, i) => parseCell(c, i)), final: true }] }, rhythm: { meter, cells },
});
const sym = (id: string) => SYMBOLS.find((s) => s.id === id)!.score;
const road = (id: string) => ROADMAPS.find((s) => s.id === id)!.score;

export const UNITS: Unit[] = [
  { id: 'start', title: 'First steps', lessons: [
    { id: 'staff', title: 'Lines, spaces and up', blurb: 'What the five lines actually tell you', quiz: cfg(['landmarks'], { range: 'landmarks' }), cards: [
      { title: 'Higher on the page sounds higher', body: 'The staff is five lines and the four spaces between them. Each line and each space is one letter name. Move up one spot and you move up one letter.', score: one('treble', ns('E4 F4 G4 A4')), play: [64, 65, 67, 69] },
      { title: 'Seven letters, then repeat', body: 'Music uses only A to G. After G comes A again. The curl of the treble clef wraps around one line and names it G.', score: one('treble', ns('G4', 'w')), play: [67] },
      { title: 'Middle C hangs below', body: 'Middle C sits on its own short line, called a ledger line, just under the treble staff. It is the first landmark to know by sight.', score: one('treble', ns('C4', 'w')), play: [60] } ] },
    { id: 'landmarks', title: 'Read from landmarks', blurb: 'Three anchors beat any mnemonic', quiz: cfg(['landmarks'], { range: 'landmarks' }), cards: [
      { title: 'Skip the rhymes', body: '"Every Good Boy…" makes you count up from the bottom each time. Fast readers know a few landmark notes instantly and look at the distance to the next note.', score: one('treble', ns('C4 G4 C5', 'h')), play: [60, 67, 72] },
      { title: 'Your treble anchors', body: 'Middle C is below the staff. Treble G is on the curl. The next C is in the third space. Every other note in the staff is at most two spots from one of these.', score: one('treble', [...ns('G4 A4', 'h')]), play: [67, 69] },
      { title: 'Say the distance', body: 'See the second note here? Do not count from the bottom. It is a skip above Treble G, so it is B.', score: one('treble', ns('G4 B4', 'h')), play: [67, 71] } ] },
    { id: 'intervals', title: 'Steps and skips', blurb: 'Read the shape, not the letters', quiz: cfg(['intervals']), cards: [
      { title: 'Steps change type', body: 'A step (2nd) goes from a line to the very next space, or a space to the next line.', score: one('treble', ns('F4 G4', 'h')), play: [65, 67] },
      { title: 'Skips keep type', body: 'A skip (3rd) goes line to line or space to space, jumping over one letter.', score: one('treble', ns('F4 A4', 'h')), play: [65, 69] },
      { title: 'Fifths look like a wider skip', body: 'A 5th also stays line to line or space to space, but leaps over one line or space of the same kind. Three notes stacked in skips span a 5th.', score: one('treble', ns('F4 C5', 'h')), play: [65, 72] },
      { title: 'Even numbers switch', body: '2nds, 4ths, 6ths and octaves go line to space or space to line. 3rds, 5ths and 7ths stay the same kind. That one rule cuts your options in half.', score: one('treble', ns('F4 B4 F4 F5')), play: [65, 71, 65, 77] } ] },
    { id: 'values', title: 'How long notes last', blurb: 'Whole, half, quarter, eighth and their rests', quiz: cfg(['values']), practice: { label: 'Tap some rhythms', href: '#/rhythm' }, cards: [
      { title: 'Each value is half the last', body: 'A whole note lasts four beats, a half note two, a quarter note one. Two eighth notes fit in one beat.', ...rh('4/4', 'h', 'q', '8 8') },
      { title: 'Silence is written too', body: 'Every note value has a matching rest. Count rests as carefully as notes.', ...rh('4/4', 'q', 'qr', 'q', 'qr') },
      { title: 'A dot adds half', body: 'A dotted half is 2 + 1 = 3 beats. A dotted quarter is 1 + ½ = 1½ beats.', ...rh('4/4', 'q. 8', 'h') } ] } ] },
  { id: 'clefs', title: 'Every clef', lessons: [
    { id: 'treble', title: 'Treble clef, whole staff', blurb: 'Fill in the gaps between anchors', quiz: cfg(['notes']), cards: [
      { title: 'One step from an anchor', body: 'F and A hug Treble G. B and D hug the third-space C. Learn these four neighbors and most of the staff is covered.', score: one('treble', ns('F4 A4 B4 D5')), play: [65, 69, 71, 74] },
      { title: 'The top of the staff', body: 'F sits on the top line. G rests just on top of it.', score: one('treble', ns('F5 G5', 'h')), play: [77, 79] } ] },
    { id: 'bass', title: 'Bass clef', blurb: 'The two dots mark F', quiz: cfg(['landmarks', 'notes'], { clefs: ['bass'] }), cards: [
      { title: 'The F clef', body: 'The bass clef\'s two dots sit on either side of the F line. That line is Bass F, your main anchor.', score: one('bass', ns('F3', 'w')), play: [53] },
      { title: 'C is above and inside', body: 'Middle C is on a ledger line just above the staff. The next C down is in the second space.', score: one('bass', ns('C4 C3', 'h')), play: [60, 48] },
      { title: 'G at the bottom', body: 'The bottom line is G. The note hanging off it is F.', score: one('bass', ns('G2 F2', 'h')), play: [43, 41] } ] },
    { id: 'cclefs', title: 'Alto and tenor clefs', blurb: 'Find middle C and you can read both', quiz: cfg(['landmarks', 'notes'], { clefs: ['alto', 'tenor'] }), cards: [
      { title: 'C clefs point at middle C', body: 'The center of the clef, where the two curves meet, marks middle C. In alto clef (viola) that is the middle line.', score: one('alto', ns('C4', 'w')), play: [60] },
      { title: 'Tenor moves it up', body: 'Tenor clef uses the same symbol one line higher. High cello, bassoon and trombone parts use it.', score: one('tenor', ns('C4', 'w')), play: [60] },
      { title: 'Same shapes, new anchors', body: 'Steps and skips look identical in every clef. Learn C, then F below and G above, and read by interval.', score: one('alto', ns('F3 C4 G4', 'h')), play: [53, 60, 67] } ] },
    { id: 'grand', title: 'The grand staff', blurb: 'Two clefs, one piano', quiz: cfg(['notes'], { clefs: ['treble', 'bass'], grand: true }), cards: [
      { title: 'Middle C is the hinge', body: 'Piano music joins treble and bass with a brace. Middle C sits exactly between them, one ledger line from either staff.', score: one('grand', [{ keys: [parsePitch('C4')], dur: 'h' }, { bass: [parsePitch('C4')], dur: 'h' }]), play: [60, 60] },
      { title: 'It mirrors', body: 'The anchors are symmetrical. Treble G is a 5th above middle C; Bass F is a 5th below.', score: one('grand', [{ keys: [parsePitch('G4')], bass: [parsePitch('F3')], dur: 'w' }]), play: [53, 67] },
      { title: 'Read from the bottom up', body: 'When both hands play together, read the lowest note first. It is usually the harmony\'s foundation.', score: one('grand', [{ keys: [parsePitch('E4')], bass: [parsePitch('C3')], dur: 'h' }, { keys: [parsePitch('D4')], bass: [parsePitch('G3')], dur: 'h' }]), play: [48, 64, 55, 62] } ] },
    { id: 'ledger', title: 'Ledger lines', blurb: 'Count thirds, not lines', quiz: cfg(['notes'], { range: 'ledger' }), cards: [
      { title: 'Lines go up in skips', body: 'The staff keeps going. Ledger-line notes above the treble staff are A, C, E, each a skip apart.', score: one('treble', ns('A5 C6 E6')), play: [81, 84, 88] },
      { title: 'Below, it is A too', body: 'Below the staff: C on the first ledger line, A on the second, F on the third.', score: one('treble', ns('C4 A3 F3')), play: [60, 57, 53] },
      { title: 'Anchor on the Cs', body: 'High C is two ledger lines above treble. Low C is two ledger lines below bass. That symmetry gives you two more landmarks.', score: one('grand', [{ keys: [parsePitch('C6')], bass: [parsePitch('C2')], dur: 'w' }]), play: [36, 84] } ] } ] },
  { id: 'rhythm', title: 'Rhythm and meter', lessons: [
    { id: 'meter', title: 'Time signatures', blurb: 'How many, and of what', quiz: cfg(['meter'], { meters: ['4/4', '3/4', '2/4'] }), practice: { label: 'Tap in 3/4', href: '#/rhythm/waltz' }, cards: [
      { title: 'Two numbers', body: 'The top number is how many beats fill a measure. The bottom says which note gets counted: 4 means quarter notes, 8 means eighth notes.', ...rh('4/4', 'q', 'q', 'q', 'q') },
      { title: 'Three feels different', body: 'In 3/4 the strong beat comes every three: ONE two three. That is a waltz.', ...rh('3/4', 'q', '8 8', 'q') } ] },
    { id: 'compound', title: 'How to spot a 6/8 groove', blurb: 'Six eighths, but only two beats', quiz: cfg(['meter'], { meters: ['6/8', '3/4', '12/8', '9/8'] }), practice: { label: 'Tap in 6/8', href: '#/rhythm/sixeight' }, cards: [
      { title: 'Look at the beams', body: '6/8 and 3/4 both hold six eighth notes. In 6/8 they are beamed in two groups of three.', ...rh('6/8', '8 8 8', '8 8 8') },
      { title: 'Feel two', body: 'Tap your foot twice per measure, once per group. Each foot tap is a dotted quarter. Say "ONE la li TWO la li".', ...rh('6/8', 'q 8', 'q 8') },
      { title: 'The same six in 3/4', body: 'Now beamed in twos, three beats per measure. Same number of notes, completely different groove.', ...rh('3/4', '8 8', '8 8', '8 8') } ] },
    { id: 'dotted', title: 'Dotted rhythms', blurb: 'Long–short, and how to count it', quiz: cfg(['values', 'meter'], { meters: ['4/4', '3/4', '2/4'] }), practice: { label: 'Tap dotted rhythms', href: '#/rhythm/dotted' }, cards: [
      { title: 'Dotted quarter, eighth', body: 'Count "1 & 2 &". Play on 1, hold through 2, and play the eighth on the "&" of 2.', ...rh('4/4', 'q. 8', 'q', 'q') },
      { title: 'Dotted eighth, sixteenth', body: 'The same shape twice as fast. The short note is the "a" right before the next beat.', ...rh('4/4', '8. 16', '8. 16', 'h') } ] },
    { id: 'sync', title: 'Syncopation and triplets', blurb: 'Accent where nobody expects it', quiz: cfg(['values', 'meter'], { meters: ['4/4', '3/4', '6/8'] }), practice: { label: 'Tap syncopation', href: '#/rhythm/sync' }, cards: [
      { title: 'Play across the beat', body: 'Eighth–quarter–eighth puts the long note on the "&" of 1, so it hides beat 2. Keep your foot steady and let the notes lean against it.', ...rh('4/4', '8 q 8', 'q', 'q') },
      { title: 'Triplets: three in the space of two', body: 'A 3 over the beam means three even notes in one beat. Say "tri-po-let".', ...rh('4/4', '8t 8t 8t', 'q', '8t 8t 8t', 'q') } ] },
    { id: 'odd', title: 'Odd meters: 5/4 and 7/8', blurb: 'Hear them as twos and threes', quiz: cfg(['meter'], { meters: ['5/4', '7/8', '4/4', '6/8'] }), practice: { label: 'Tap in 7/8', href: '#/rhythm/seven' }, cards: [
      { title: 'Five is 3 + 2', body: 'Do not count to five. Feel a group of three then a group of two.', ...rh('5/4', 'q', 'q', 'q', 'q', 'q') },
      { title: 'Seven is 2 + 2 + 3', body: 'In 7/8 the eighth note stays constant and the beats are uneven. Two short beats, then a long one.', ...rh('7/8', '8 8', '8 8', '8 8 8') } ] } ] },
  { id: 'keys', title: 'Keys and accidentals', lessons: [
    { id: 'acc', title: 'Sharps, flats, naturals', blurb: 'And how long they last', quiz: cfg(['accidentals'], { shape: 'measure' }), cards: [
      { title: 'One half step', body: 'A sharp raises a note a half step, a flat lowers it, a natural cancels either.', score: one('treble', ns('F4 F#4 B4 Bb4')), play: [65, 66, 71, 70] },
      { title: 'They last the whole measure', body: 'An accidental applies to that line or space until the barline. The last note here is still F♯.', score: one('treble', ns('F#4 G4 A4 F#4')), play: [66, 67, 69, 66] },
      { title: 'Doubles', body: 'A double sharp (an x) raises two half steps, a double flat lowers two. F𝄪 sounds like G, but it is still read as an F.', score: one('treble', ns('F##4 Bbb4', 'h')), play: [67, 69] } ] },
    { id: 'keysig', title: 'Reading key signatures', blurb: 'Two tricks cover all fifteen', quiz: cfg(['keys']), cards: [
      { title: 'Sharps: last one up a half step', body: 'Take the last sharp and go up a half step. Here it is C♯, so the key is D major.', score: one('treble', [], { key: 2 }), play: [62, 66, 69], chord: true },
      { title: 'Flats: second to last', body: 'The second-to-last flat names the key. Here it is E♭ major. One flat alone is F major.', score: one('treble', [], { key: -3 }), play: [63, 67, 70], chord: true },
      { title: 'The circle of fifths', body: 'Each step clockwise adds a sharp; each step the other way adds a flat. Every signature also has a relative minor, three half steps below the major.', score: one('bass', [], { key: 4 }) } ] },
    { id: 'inkey', title: 'Reading in a key', blurb: 'Carry the signature with you', quiz: cfg(['notes'], { key: 2, shape: 'measure' }), cards: [
      { title: 'It applies everywhere', body: 'A sharp on the F line in the signature affects every F, in every octave, for the whole piece.', score: one('treble', ns('F#4 A4 D5 F#5'), { key: 2 }), play: [66, 69, 74, 78] } ] },
    { id: 'quality', title: 'Major or minor?', blurb: 'Put a quality on every interval', quiz: cfg(['quality']), cards: [
      { title: 'Count half steps', body: 'C to E is four half steps: a major 3rd. E to G is three: a minor 3rd. They look identical, so you need the letters.', score: one('treble', ns('C4 E4 E4 G4')), play: [60, 64, 64, 67] },
      { title: 'Perfect ones', body: '4ths and 5ths on natural notes are perfect, except between B and F.', score: one('treble', [{ keys: ns('C4 G4').map((n) => n.keys![0]), dur: 'h' }, { keys: ns('F4 B4').map((n) => n.keys![0]), dur: 'h' }]), play: [60, 67] } ] } ] },
  { id: 'chords', title: 'Chords and lead sheets', lessons: [
    { id: 'triads', title: 'Triads look like snowmen', blurb: 'Three lines or three spaces', quiz: cfg(['chords']), cards: [
      { title: 'Stacked skips', body: 'A triad in root position sits on three lines or three spaces in a row. The bottom note names it.', score: one('treble', [{ keys: ns('F4 A4 C5').map((n) => n.keys![0]), dur: 'w' }]), play: [65, 69, 72], chord: true },
      { title: 'Major and minor', body: 'Lower the middle note a half step and major becomes minor.', score: one('treble', [{ keys: ns('F4 A4 C5').map((n) => n.keys![0]), dur: 'h' }, { keys: ns('F4 Ab4 C5').map((n) => n.keys![0]), dur: 'h' }]), play: [65, 68, 72], chord: true } ] },
    { id: 'lead', title: 'Chord symbols', blurb: 'Cmaj7, F♯m7♭5, G/B', quiz: cfg(['symbols7']), cards: [
      { title: 'Melody below, harmony above', body: 'A lead sheet gives one melody line with chord symbols. You decide how to voice them. A bare letter means major; a small m means minor.', score: one('treble', [{ ...ns('E5')[0], chord: 'C' }, ...ns('D5 C5 G4')], { time: '4/4' }), play: [60, 64, 67], chord: true },
      { title: '7 is not maj7', body: 'C7 adds B♭ (ten half steps up). Cmaj7 adds B (eleven). m7♭5 is a minor 7th chord with its 5th lowered.', score: one('treble', [{ ...ns('B4', 'h')[0], chord: 'Cmaj7' }, { ...ns('Bb4', 'h')[0], chord: 'C7' }]), play: [60, 64, 67, 71], chord: true },
      { title: 'Slash chords', body: 'G/B means a G chord with B as the lowest note. The letter after the slash is only the bass.', score: one('treble', [{ ...ns('D5', 'h')[0], chord: 'G/B' }, { ...ns('C5', 'h')[0], chord: 'C' }]), play: [47, 67, 74], chord: true } ] },
    { id: 'nash', title: 'Nashville numbers', blurb: 'One chart, any key', quiz: cfg(['nashville'], { key: 'any' }), cards: [
      { title: 'Numbers replace letters', body: 'Number the notes of the scale 1 to 7. In G, 1 is G, 4 is C and 5 is D. If the singer changes key, the chart does not.', score: one('treble', [{ ...ns('B4', 'h')[0], chord: '1' }, { ...ns('C5', 'h')[0], chord: '4' }], { key: 1 }), play: [67, 71, 74], chord: true },
      { title: 'Minor chords', body: 'In a major key the 2, 3 and 6 are minor, written 2m, 3m, 6m (some charts use a dash: 6-). In G, 6m is Em.', score: one('treble', [{ ...ns('G4', 'h')[0], chord: '6m' }, { ...ns('A4', 'h')[0], chord: '5' }], { key: 1 }), play: [64, 67, 71], chord: true } ] } ] },
  { id: 'tabdrums', title: 'TAB and drums', lessons: [
    { id: 'tab', title: 'Reading TAB', blurb: 'Lines are strings, numbers are frets', quiz: cfg(['tab']), cards: [
      { title: 'The top line is the thinnest string', body: 'TAB shows the neck as if you were looking down at it. The top line is high E, the bottom line low E. 0 means open.', score: one('guitar', [{ tab: [{ s: 6, f: 0 }], dur: 'q' }, { tab: [{ s: 5, f: 0 }], dur: 'q' }, { tab: [{ s: 4, f: 0 }], dur: 'q' }, { tab: [{ s: 3, f: 0 }], dur: 'q' }]), play: [40, 45, 50, 55] },
      { title: 'Stems give the rhythm', body: 'Good TAB adds stems and beams, read exactly like ordinary notes. Numbers stacked vertically are strummed together.', score: one('guitar', [{ tab: [{ s: 5, f: 3 }], dur: '8', beam: 0 }, { tab: [{ s: 4, f: 2 }], dur: '8', beam: 0 }, { tab: [{ s: 3, f: 0 }], dur: 'q' }, { tab: [{ s: 5, f: 3 }, { s: 4, f: 2 }, { s: 3, f: 0 }, { s: 2, f: 1 }, { s: 1, f: 0 }], dur: 'h' }], { time: '4/4' }), play: [48, 52, 55, 60, 64], chord: true } ] },
    { id: 'basstab', title: 'Bass TAB', blurb: 'Four lines, tuned in fourths', quiz: cfg(['tab'], { instrument: 'bass' }), cards: [
      { title: 'E A D G from the bottom', body: 'Bass TAB has four lines. The open strings match the lowest four of a guitar, an octave down.', score: one('bass4', [{ tab: [{ s: 4, f: 0 }], dur: 'q' }, { tab: [{ s: 4, f: 3 }], dur: 'q' }, { tab: [{ s: 3, f: 0 }], dur: 'q' }, { tab: [{ s: 3, f: 2 }], dur: 'q' }]), play: [28, 31, 33, 35] } ] },
    { id: 'drums', title: 'Drum notation', blurb: 'Each line is a drum, x means metal', quiz: cfg(['drums']), cards: [
      { title: 'Position is instrument', body: 'The percussion clef has no pitches. Feet are at the bottom, drums in the middle, cymbals on top.', score: one('percussion', [{ drum: ['f/4'], dur: 'q' }, { drum: ['c/5'], dur: 'q' }, { drum: ['e/5'], dur: 'q' }, { drum: ['g/5/x2'], dur: 'q' }]) },
      { title: 'Your first groove', body: 'Eighth notes on the hi-hat, bass drum on 1 and 3, snare on 2 and 4. This is the backbone of rock and pop.', score: one('percussion', [['f/4', 'g/5/x2'], ['g/5/x2'], ['c/5', 'g/5/x2'], ['g/5/x2'], ['f/4', 'g/5/x2'], ['g/5/x2'], ['c/5', 'g/5/x2'], ['g/5/x2']].map((d, i) => ({ drum: d, dur: '8', beam: i >> 1 })), { time: '4/4' }) } ] } ] },
  { id: 'expression', title: 'Expression and roadmaps', lessons: [
    { id: 'dyn', title: 'Dynamics', blurb: 'From pp to ff', quiz: cfg(['dynamics']), cards: [
      { title: 'p soft, f loud, m medium', body: 'mp is medium soft, mf medium loud. Doubling a letter makes it stronger: pp is very soft, ff very loud.', score: sym('mf') },
      { title: 'Hairpins', body: 'An opening wedge is a crescendo, gradually louder. A closing wedge is a diminuendo.', score: sym('cresc') } ] },
    { id: 'artic', title: 'Articulations', blurb: 'How each note starts and stops', quiz: cfg(['articulation']), cards: [
      { title: 'Dots and lines', body: 'A dot above or below the notehead is staccato: short. Do not confuse it with the dot beside a note, which adds length.', score: sym('stacc') },
      { title: 'Accents', body: 'A sideways wedge means hit it harder. A short line (tenuto) means give it full value.', score: sym('accent') },
      { title: 'Slur or tie?', body: 'The same curve. Between two different pitches it is a slur, played smoothly. Between two identical pitches it is a tie: one long note.', score: sym('tie') } ] },
    { id: 'roads', title: 'Repeats and codas', blurb: 'Never get lost in the form', quiz: cfg(['roadmap', 'navigation']), cards: [
      { title: 'Repeat signs', body: 'Two dots by a double barline mean go back to the matching sign, or to the beginning if there is none.', score: road('rep') },
      { title: 'Endings', body: 'Play the 1st ending, repeat, then skip it and take the 2nd.', score: road('endings') },
      { title: 'D.S. al Coda', body: 'Go back to the sign, play until "To Coda", then jump to the coda symbol. Scan for these before you start playing.', score: road('dscoda') } ] } ] },
];
export const LESSONS = UNITS.flatMap((u) => u.lessons);
