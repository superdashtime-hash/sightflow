import type { Fretted } from './instruments';
import type { DrillCfg } from './questions';
import type { RhythmCfg } from './rhythm';
import { above, chordTones, dia, midi, parsePitch, type Clef } from './theory';
import { parseCell } from './rhythm';
import type { Score, SMeasure, SNote } from './score';
import { SCALES, seat } from './questions-more';
import { ROADMAPS, RUDIMENTS, SYMBOLS } from './symbols';

export interface Card { title: string; body: string; score?: Score; play?: number[]; chord?: boolean; rhythm?: { meter: RhythmCfg['meter']; cells: string[] };
  /** Pictures other than a staff. */
  valves?: string; box?: string; neck?: { ins: Fretted; midi: number }; chords?: number[][] }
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

const chord = (root: string, q: string) => chordTones(parsePitch(root), q);
const scale = (root: string, id: string): Pick<Card, 'score' | 'play'> => { const ps = SCALES.find((x) => x.id === id)!.tones.map(([a, b]) => above(parsePitch(root), a, b)); return { score: one('treble', ps.map((p) => ({ keys: [p], dur: 'q' }))), play: ps.map(midi) }; };
const stack = (clef: Clef, x: Partial<Score>, ...cs: ReturnType<typeof chord>[]): Pick<Card, 'score' | 'chords'> => { const seated = cs.map((c) => (dia(c[0]) < 26 && clef === 'treble' ? seat(clef, c) : c)); return { score: one(clef, seated.map((keys) => ({ keys, dur: cs.length > 1 ? 'h' : 'w' })), x), chords: seated.map((c) => c.map(midi)) }; };
const sticks = (id: string): Pick<Card, 'score'> => { const st = RUDIMENTS.find((r) => r.id === id)!.sticks.split(' '), g = st.length === 12 ? 6 : 4; return { score: one('rhythm', st.map((lab, i) => ({ dur: '16', lab, beam: Math.floor(i / g) }))) }; };
const lift = (c: ReturnType<typeof chord>, n: number) => { const a = c.map((p) => ({ ...p })); for (let i = 0; i < n; i++) { const p = a.shift()!; a.push({ ...p, o: p.o + 1 }); } return a; };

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
      { title: 'A dot adds half', body: 'A dotted half is 2 + 1 = 3 beats. A dotted quarter is 1 + ½ = 1½ beats.', ...rh('4/4', 'q. 8', 'h') } ] },
{ id: 'shapes', title: 'Read the shape of a line', blurb: 'Contour first, names second', quiz: cfg(['intervals', 'landmarks']), cards: [
      { title: 'Phone-number reading', body: 'You do not read words letter by letter. A run of steps is one shape: say "scale up" and only name where it starts and stops.', score: one('treble', ns('C4 D4 E4 F4 G4')), play: [60, 62, 64, 65, 67] },
      { title: 'Spot the broken chord', body: 'Three skips in a row are a chord laid on its side. All on lines, or all in spaces.', score: one('treble', ns('F4 A4 C5 A4')), play: [65, 69, 72, 69] },
      { title: 'Mind the turn', body: 'Your eye only needs to stop where the line changes direction. Here that is the third note.', score: one('treble', ns('E4 F4 G4 F4 E4')), play: [64, 65, 67, 65, 64] } ] },
    { id: 'ahead', title: 'Look ahead', blurb: 'The habit that makes reading flow', quiz: cfg(['notes'], { shape: 'measure' }), practice: { label: 'Try the Flow game', href: '#/flow' }, cards: [
      { title: 'Eyes in front of hands', body: 'While you play one beat, your eyes should already be on the next. Start by looking one note ahead, then a beat, then a bar.', score: one('treble', ns('G4 A4 B4 C5')), play: [67, 69, 71, 72] },
      { title: 'Five seconds before you start', body: 'Check the clef, the key, the meter, and the hardest-looking bar. Set your tempo by that bar, not by the first one.', score: one('treble', ns('F#4 A4 D5 F#5'), { key: 2, time: '4/4' }), play: [66, 69, 74, 78] },
      { title: 'Do not stop', body: 'A wrong note passes in a moment; stopping breaks the music. Keep the beat going and catch the next note.', ...rh('4/4', 'q', 'q', '8 8', 'q') } ] } ] },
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
      { title: 'Anchor on the Cs', body: 'High C is two ledger lines above treble. Low C is two ledger lines below bass. That symmetry gives you two more landmarks.', score: one('grand', [{ keys: [parsePitch('C6')], bass: [parsePitch('C2')], dur: 'w' }]), play: [36, 84] } ] },
{ id: 'octaveclef', title: 'The little 8 and 8va', blurb: 'When music sounds an octave away', quiz: cfg(['ornaments', 'notes']), cards: [
      { title: 'Written where it is easy to read', body: 'Tenor voice, guitar and double bass sound an octave below what is written. Piccolo and soprano recorder sound an octave above. It keeps their notes on the staff.', score: one('treble', ns('C5', 'w')), play: [60] },
      { title: '8va', body: 'A dashed line marked 8va means play those notes an octave higher than written. It saves you from counting ledger lines.', score: sym('ottava'), play: [79, 81, 83, 84] } ] },
    { id: 'switch', title: 'Changing clefs', blurb: 'Same note, different seat', quiz: cfg(['landmarks', 'notes'], { clefs: ['treble', 'bass', 'alto', 'tenor'] }), cards: [
      { title: 'Middle C in treble', body: 'In treble clef, middle C hangs one ledger line below the staff.', score: one('treble', ns('C4', 'w')), play: [60] },
      { title: 'The same key in bass', body: 'In bass clef it floats one ledger line above. Nothing about the sound has changed.', score: one('bass', ns('C4', 'w')), play: [60] },
      { title: 'And in alto', body: 'In alto clef it is right in the middle. When a part changes clef, find middle C first and read outward.', score: one('alto', ns('C4', 'w')), play: [60] } ] } ] },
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
      { title: 'Seven is 2 + 2 + 3', body: 'In 7/8 the eighth note stays constant and the beats are uneven. Two short beats, then a long one.', ...rh('7/8', '8 8', '8 8', '8 8 8') } ] },
{ id: 'count', title: 'Count out loud', blurb: '1 & 2 & and 1 e & a', quiz: cfg(['values', 'meter'], { meters: ['4/4', '3/4', '2/4'] }), practice: { label: 'Tap 16th notes', href: '#/rhythm/sixteen' }, cards: [
      { title: 'Eighths: 1 & 2 &', body: 'Say the number on the beat and "and" halfway to the next. Your foot goes down on numbers and up on "and".', ...rh('4/4', '8 8', '8 8', '8 8', '8 8') },
      { title: 'Sixteenths: 1 e & a', body: 'Four even syllables per beat. Every 16th rhythm is some of these syllables left out.', ...rh('4/4', '16 16 16 16', 'q', '16 16 16 16', 'q') },
      { title: 'Leave some out', body: 'Eighth plus two sixteenths is "1 & a". Two sixteenths plus an eighth is "1 e &".', ...rh('4/4', '8 16 16', 'q', '16 16 8', 'q') } ] },
    { id: 'swing', title: 'Swing', blurb: 'Written straight, played long and short', quiz: cfg(['values', 'meter'], { meters: ['4/4', '12/8', '3/4'] }), practice: { label: 'Tap swing', href: '#/rhythm/swing' }, cards: [
      { title: 'What you see', body: 'Jazz charts write plain eighth notes and put "Swing" at the top.', ...rh('4/4', '8 8', '8 8', '8 8', 'q') },
      { title: 'What you play', body: 'The first eighth takes two thirds of the beat and the second takes one third, like a triplet with its middle missing.', ...rh('4/4', 'qt 8t', 'qt 8t', 'qt 8t', 'q') } ] },
    { id: 'grooves', title: 'Clave, tresillo and friends', blurb: 'Five patterns behind a lot of music', quiz: cfg(['meter', 'values']), practice: { label: 'Tap son clave', href: '#/rhythm/clave' }, cards: [
      { title: 'Tresillo', body: 'Eight eighths grouped 3 + 3 + 2. You hear it in Cuban music, New Orleans bass lines and most of today\'s pop.', ...rh('4/4', 'q. q. q') },
      { title: 'Son clave', body: 'Tresillo in one bar, then two notes in the next. This is its two side. Everyone in the band locks to it.', ...rh('4/4', 'qr q q qr') },
      { title: 'Charleston', body: 'One long, one short, then space. The classic rhythm for comping behind a jazz solo.', ...rh('4/4', 'q. 8 hr') },
      { title: 'Habanera', body: 'Long, short, then two even notes. You will know it from Carmen, and from tango.', ...rh('2/4', '8. 16 8 8') } ] },
    { id: 'pickup', title: 'Pickups and ties', blurb: 'Starting early, holding over', quiz: cfg(['articulation', 'values']), cards: [
      { title: 'Starting before the first beat', body: 'A pickup is a short, incomplete bar before bar 1. Count the missing beats silently and come in on the last one.', score: { clef: 'treble', time: '3/4', measures: [{ notes: ns('G4') }, { notes: ns('C5 E5 G5'), final: true }] }, play: [67, 72, 76, 79] },
      { title: 'Ties carry over', body: 'A tie joins two notes of the same pitch. Play the first and hold through the second without playing again.', score: sym('tie') } ] } ] },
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
      { title: 'Perfect ones', body: '4ths and 5ths on natural notes are perfect, except between B and F.', score: one('treble', [{ keys: ns('C4 G4').map((n) => n.keys![0]), dur: 'h' }, { keys: ns('F4 B4').map((n) => n.keys![0]), dur: 'h' }]), play: [60, 67] } ] },
{ id: 'majorscale', title: 'The major scale', blurb: 'Whole, whole, half', quiz: cfg(['scales']), cards: [
      { title: 'One recipe', body: 'Whole, whole, half, whole, whole, whole, half. Start anywhere, follow that recipe, and you get a major scale.', ...scale('C4', 'major') },
      { title: 'Why sharps appear', body: 'From G, the recipe needs an F♯ to make the last half step. That is all a key signature is: the recipe\'s leftovers.', ...scale('G4', 'major') } ] },
    { id: 'minorscales', title: 'Minor scales', blurb: 'Natural and harmonic', quiz: cfg(['scales']), cards: [
      { title: 'Natural minor', body: 'Lower the 3rd, 6th and 7th of major. A minor uses the same notes as C major, starting on A.', ...scale('A4', 'minor') },
      { title: 'Harmonic minor', body: 'Raise the 7th back up so it pulls to the top. In a minor key, an extra sharp in the music is usually this note.', ...scale('A4', 'harm') } ] },
    { id: 'modes', title: 'Modes and pentatonics', blurb: 'One changed note, a whole new mood', quiz: cfg(['scales'], { adaptive: false }), cards: [
      { title: 'Dorian', body: 'Natural minor with a raised 6th. Cool rather than sad: think of "So What" or "Scarborough Fair".', ...scale('D4', 'dorian') },
      { title: 'Mixolydian', body: 'Major with a lowered 7th. Rock, blues and bagpipes live here.', ...scale('G4', 'mixo') },
      { title: 'Lydian', body: 'Major with a raised 4th. Floating and bright, and a favorite in film scores.', ...scale('F4', 'lydian') },
      { title: 'Pentatonic', body: 'Drop two notes and nothing can clash. On the page it looks like a scale with holes in it.', ...scale('C4', 'pent') } ] },
    { id: 'enharmonics', title: 'Two names, one note', blurb: 'F♯ and G♭ are the same key', quiz: cfg(['enharm']), cards: [
      { title: 'Same sound', body: 'F♯ and G♭ are the same key on a piano. The spelling tells you which letter of the scale it belongs to.', score: one('treble', ns('F#4 Gb4', 'h')), play: [66, 66] },
      { title: 'White keys too', body: 'E♯ is F and C♭ is B. They appear so that every scale uses each letter exactly once.', score: one('treble', ns('E#4 F4', 'h')), play: [65, 65] } ] },
    { id: 'solfege', title: 'Do, Re, Mi', blurb: 'Sing what you see', quiz: cfg(['solfege']), practice: { label: 'Solfege in any key', href: '#/play/solfege' }, cards: [
      { title: 'Do is home', body: 'In movable-do solfege, Do is always the first note of the major key. Sing the scale: Do Re Mi Fa Sol La Ti Do.', ...scale('C4', 'major') },
      { title: 'Find Do, then measure', body: 'In F major, F is Do. A note two spaces up from Do is Sol. Sing Do, then leap.', score: one('treble', ns('F4 C5', 'h'), { key: -1 }), play: [65, 72] } ] } ] },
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
      { title: 'Minor chords', body: 'In a major key the 2, 3 and 6 are minor, written 2m, 3m, 6m (some charts use a dash: 6-). In G, 6m is Em.', score: one('treble', [{ ...ns('G4', 'h')[0], chord: '6m' }, { ...ns('A4', 'h')[0], chord: '5' }], { key: 1 }), play: [64, 67, 71], chord: true } ] },
{ id: 'sevenths', title: 'Seventh chords', blurb: 'Four lines or four spaces', quiz: cfg(['chords'], { adaptive: false }), cards: [
      { title: 'One more skip', body: 'Add another skip on top of a triad and you have a 7th chord: four notes in a tidy stack.', ...stack('treble', {}, chord('F4', 'maj7')) },
      { title: 'Three common colors', body: 'Major 7th is soft, dominant 7th wants to move, minor 7th is mellow. The accidentals tell them apart.', ...stack('treble', {}, chord('C4', 'maj7'), chord('C4', '7'), chord('C4', 'm7')) } ] },
    { id: 'inversions', title: 'Inversions', blurb: 'Same chord, different bottom', quiz: cfg(['inversions']), cards: [
      { title: 'Move the bottom note up', body: 'C E G becomes E G C, then G C E. Still a C chord each time.', ...stack('treble', {}, chord('C4', 'maj'), lift(chord('C4', 'maj'), 1), lift(chord('C4', 'maj'), 2)) },
      { title: 'Look for the gap', body: 'An inverted triad has one gap wider than a skip, a 4th. The note at the top of that gap is the root.', ...stack('treble', {}, lift(chord('F4', 'maj'), 2)) } ] },
    { id: 'roman', title: 'Roman numerals', blurb: 'What a chord does, not what it is called', quiz: cfg(['roman'], { key: 'any' }), cards: [
      { title: 'Number the scale', body: 'Build a chord on each note of the key. Capitals are major and lowercase minor: I ii iii IV V vi vii°.', ...stack('treble', { key: 1 }, chord('G4', 'maj'), chord('C5', 'maj'), chord('D5', 'maj')) },
      { title: 'Three do most of the work', body: 'I is home, IV moves away, V pulls back. Thousands of songs use only these and vi.', ...stack('treble', {}, chord('C4', 'maj'), chord('F4', 'maj'), chord('G4', 'maj'), chord('A4', 'm')) } ] },
    { id: 'cadences', title: 'Cadences', blurb: 'Musical punctuation', quiz: cfg(['cadence'], { key: 'any' }), cards: [
      { title: 'Full stop', body: 'V to I is an authentic cadence. It sounds finished.', ...stack('treble', { }, lift(chord('G4', 'maj'), 0), lift(chord('C5', 'maj'), 0)) },
      { title: 'Comma', body: 'Stopping on V is a half cadence. The music is waiting for an answer.', ...stack('treble', {}, chord('C4', 'maj'), chord('G4', 'maj')) },
      { title: 'Surprise', body: 'V to vi is a deceptive cadence. You expected home and got its minor cousin.', ...stack('treble', {}, chord('G4', 'maj'), chord('A4', 'm')) } ] } ] },
  { id: 'tabdrums', title: 'TAB and drums', lessons: [
    { id: 'tab', title: 'Reading TAB', blurb: 'Lines are strings, numbers are frets', quiz: cfg(['tab']), cards: [
      { title: 'The top line is the thinnest string', body: 'TAB shows the neck as if you were looking down at it. The top line is high E, the bottom line low E. 0 means open.', score: one('guitar', [{ tab: [{ s: 6, f: 0 }], dur: 'q' }, { tab: [{ s: 5, f: 0 }], dur: 'q' }, { tab: [{ s: 4, f: 0 }], dur: 'q' }, { tab: [{ s: 3, f: 0 }], dur: 'q' }]), play: [40, 45, 50, 55] },
      { title: 'Stems give the rhythm', body: 'Good TAB adds stems and beams, read exactly like ordinary notes. Numbers stacked vertically are strummed together.', score: one('guitar', [{ tab: [{ s: 5, f: 3 }], dur: '8', beam: 0 }, { tab: [{ s: 4, f: 2 }], dur: '8', beam: 0 }, { tab: [{ s: 3, f: 0 }], dur: 'q' }, { tab: [{ s: 5, f: 3 }, { s: 4, f: 2 }, { s: 3, f: 0 }, { s: 2, f: 1 }, { s: 1, f: 0 }], dur: 'h' }], { time: '4/4' }), play: [48, 52, 55, 60, 64], chord: true } ] },
    { id: 'basstab', title: 'Bass TAB', blurb: 'Four lines, tuned in fourths', quiz: cfg(['tab'], { instrument: 'bass' }), cards: [
      { title: 'E A D G from the bottom', body: 'Bass TAB has four lines. The open strings match the lowest four of a guitar, an octave down.', score: one('bass4', [{ tab: [{ s: 4, f: 0 }], dur: 'q' }, { tab: [{ s: 4, f: 3 }], dur: 'q' }, { tab: [{ s: 3, f: 0 }], dur: 'q' }, { tab: [{ s: 3, f: 2 }], dur: 'q' }]), play: [28, 31, 33, 35] } ] },
    { id: 'drums', title: 'Drum notation', blurb: 'Each line is a drum, x means metal', quiz: cfg(['drums']), cards: [
      { title: 'Position is instrument', body: 'The percussion clef has no pitches. Feet are at the bottom, drums in the middle, cymbals on top.', score: one('percussion', [{ drum: ['f/4'], dur: 'q' }, { drum: ['c/5'], dur: 'q' }, { drum: ['e/5'], dur: 'q' }, { drum: ['g/5/x2'], dur: 'q' }]) },
      { title: 'Your first groove', body: 'Eighth notes on the hi-hat, bass drum on 1 and 3, snare on 2 and 4. This is the backbone of rock and pop.', score: one('percussion', [['f/4', 'g/5/x2'], ['g/5/x2'], ['c/5', 'g/5/x2'], ['g/5/x2'], ['f/4', 'g/5/x2'], ['g/5/x2'], ['c/5', 'g/5/x2'], ['g/5/x2']].map((d, i) => ({ drum: d, dur: '8', beam: i >> 1 })), { time: '4/4' }) } ] },
{ id: 'fretboard', title: 'Staff to fretboard', blurb: 'One note, several homes', quiz: cfg(['fretboard']), practice: { label: 'Fretboard drill', href: '#/play/neck' }, cards: [
      { title: 'Open strings are landmarks', body: 'Learn where your open strings sit on the staff. Every fret up from there is one half step.', score: one('treble', ns('E4', 'w')), neck: { ins: 'guitar', midi: 52 }, play: [52] },
      { title: 'Same note, other string', body: 'Fretted instruments repeat notes. Pick the spot closest to where your hand already is.', score: one('treble', ns('G4', 'w')), neck: { ins: 'guitar', midi: 55 }, play: [55] } ] },
    { id: 'boxes', title: 'Chord diagrams', blurb: 'A picture of your left hand', quiz: cfg(['chordbox']), practice: { label: 'Chord shapes drill', href: '#/play/boxes' }, cards: [
      { title: 'The neck, standing up', body: 'Vertical lines are strings, lowest-sounding on the left. The thick bar is the nut. Dots show where fingers go.', box: 'x32010', play: [48, 52, 55, 60, 64], chord: true },
      { title: 'x and o', body: 'A circle on top means let that string ring open. An x means do not play it.', box: 'xx0232', play: [50, 57, 62, 66], chord: true } ] },
    { id: 'roots', title: 'Bass lines from chord symbols', blurb: 'Roots, fifths and walking', quiz: cfg(['fretboard', 'symbols7'], { instrument: 'bass' }), cards: [
      { title: 'Start with the root', body: 'The letter of the chord symbol is your first note. Play it on beat 1 and the band knows where it is.', score: one('bass', [{ ...ns('C3', 'h')[0], chord: 'C' }, { ...ns('F2', 'h')[0], chord: 'F' }]), play: [48, 41] },
      { title: 'Add the fifth', body: 'Root and fifth fit under nearly any chord. On the staff they are the same kind: line to line, or space to space.', score: one('bass', [{ ...ns('C3')[0], chord: 'C' }, ...ns('G3 C3 G3')]), play: [48, 55, 48, 55] } ] },
    { id: 'uketab', title: 'Ukulele TAB', blurb: 'The string that breaks the rule', quiz: cfg(['tab'], { instrument: 'ukulele' }), cards: [
      { title: 'G C E A', body: 'Four lines, with A on top. On most ukuleles the bottom line, G, is higher than C and E, so lower on the page is not always lower in sound.', score: one('bass4', [4, 3, 2, 1].map((x) => ({ tab: [{ s: x, f: 0 }], dur: 'q' }))), play: [67, 60, 64, 69] } ] },
    { id: 'mandotab', title: 'Mandolin TAB', blurb: 'Tuned like a violin', quiz: cfg(['tab'], { instrument: 'mandolin' }), cards: [
      { title: 'G D A E in fifths', body: 'Four lines for four pairs of strings, E on top. Strings are a 5th apart, so seven frets up matches the next open string.', score: one('bass4', [4, 3, 2, 1].map((x) => ({ tab: [{ s: x, f: 0 }], dur: 'q' }))), play: [55, 62, 69, 76] } ] },
    { id: 'banjotab', title: 'Banjo TAB', blurb: 'Five lines and a short string', quiz: cfg(['tab'], { instrument: 'banjo' }), cards: [
      { title: 'Open G tuning', body: 'Five lines: high D, B, G, low D, and the short G string at the bottom. That short string is the highest-sounding of all and is usually played open with the thumb.', score: one('tab5', [5, 4, 3, 2, 1].map((x) => ({ tab: [{ s: x, f: 0 }], dur: 'q' }))), play: [67, 50, 55, 59, 62] } ] },
    { id: 'fills', title: 'Toms and fills', blurb: 'Reading around the kit', quiz: cfg(['drums'], { adaptive: false }), cards: [
      { title: 'Down the kit, down the staff', body: 'High tom, mid tom, floor tom step down the page as they step down in pitch.', score: one('percussion', ['e/5', 'd/5', 'a/4', 'f/4'].map((d) => ({ drum: [d], dur: 'q' }))) },
      { title: 'A classic fill', body: 'Four sixteenths on each drum, moving down. Land on the crash.', score: one('percussion', ['e/5', 'd/5', 'a/4'].flatMap((d, i) => [0, 1, 2, 3].map(() => ({ drum: [d], dur: '16' as const, beam: i }))).concat([{ drum: ['f/4', 'a/5/x2'], dur: 'q' as never, beam: 9 }]), { time: '4/4' }) } ] },
    { id: 'rudiments', title: 'Snare rudiments', blurb: 'R L R R', quiz: cfg(['rudiments']), practice: { label: 'Tap 16th notes', href: '#/rhythm/sixteen' }, cards: [
      { title: 'Letters are hands', body: 'R is right and L is left. Single strokes simply alternate.', ...sticks('single') },
      { title: 'Paradiddle', body: 'Say its name: pa-ra-did-dle. Two singles, one double, and the leading hand swaps every beat.', ...sticks('para') },
      { title: 'Double strokes', body: 'Two per hand. Played fast, this becomes a smooth roll.', ...sticks('double') } ] } ] },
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
      { title: 'D.S. al Coda', body: 'Go back to the sign, play until "To Coda", then jump to the coda symbol. Scan for these before you start playing.', score: road('dscoda') } ] },
{ id: 'tempo', title: 'Tempo words', blurb: 'Largo to Presto', quiz: cfg(['tempo']), cards: [
      { title: 'From slow to fast', body: 'Largo, Adagio, Andante, Moderato, Allegro, Presto. Learn those six in order and the rest slot in between.', ...rh('4/4', 'q', 'q', 'q', 'q') },
      { title: 'Changing speed', body: 'Ritardando (rit.) slows down. Accelerando (accel.) speeds up. A tempo returns to where you were.', ...rh('4/4', '8 8', '8 8', 'q', 'q') } ] },
    { id: 'italian', title: 'Italian in the margins', blurb: 'dolce, subito, poco a poco', quiz: cfg(['terms']), cards: [
      { title: 'Mood', body: 'Dolce is sweet, cantabile is singing, con brio has fire. They tell you how, not what.', score: one('treble', ns('G4 A4 B4 C5')), play: [67, 69, 71, 72] },
      { title: 'How much', body: 'Poco is a little, molto is a lot, subito is suddenly. "Poco a poco cresc." means louder, little by little.', score: sym('cresc') } ] },
    { id: 'ornaments', title: 'Ornaments', blurb: 'Trills, turns and grace notes', quiz: cfg(['ornaments']), cards: [
      { title: 'Trill', body: 'Alternate quickly between the written note and the one above it, for the note\'s whole length.', score: sym('trill'), play: [69, 71, 69, 71, 69, 71, 69] },
      { title: 'Grace note', body: 'A tiny note with a slash is squeezed in just before the beat. It takes almost no time.', score: sym('grace'), play: [69, 71] },
      { title: 'Turn', body: 'The sideways S circles the note: above, the note, below, the note.', score: sym('turn'), play: [71, 69, 67, 69] },
      { title: 'Rolled chord', body: 'A wavy line beside a chord means spread it from bottom to top.', score: sym('arp'), play: [60, 64, 67, 72] } ] } ] },
  { id: 'ear', title: 'Train your ear', lessons: [
    { id: 'earintervals', title: 'Hearing intervals', blurb: 'Borrow the start of songs you know', quiz: cfg(['ear']), practice: { label: 'Intervals by ear', href: '#/play/ear' }, cards: [
      { title: 'A 5th', body: 'Open and strong. "Twinkle, Twinkle" leaps a 5th between its second and third notes.', score: one('treble', ns('C4 G4', 'h')), play: [60, 67] },
      { title: 'A major 3rd', body: 'Bright and friendly: the start of "Kumbaya".', score: one('treble', ns('C4 E4', 'h')), play: [60, 64] },
      { title: 'An octave', body: 'The same note, higher: "Some-where" over the rainbow.', score: one('treble', ns('C4 C5', 'h')), play: [60, 72] } ] },
    { id: 'earchords', title: 'Hearing chords', blurb: 'Bright, dark, tense', quiz: cfg(['earchord']), practice: { label: 'Chords by ear', href: '#/play/earchord' }, cards: [
      { title: 'Major', body: 'Bright and settled.', ...stack('treble', {}, chord('C4', 'maj')) },
      { title: 'Minor', body: 'One note drops a half step and the light changes.', ...stack('treble', {}, chord('C4', 'm')) },
      { title: 'Diminished', body: 'Squeeze the top as well and it turns tense.', ...stack('treble', {}, chord('C4', 'dim')) } ] },
    { id: 'audiation', title: 'Hear it before you play it', blurb: 'Connect the page to the sound', quiz: cfg(['melody']), practice: { label: 'Match the melody', href: '#/play/melody' }, cards: [
      { title: 'Imagine first', body: 'Look at these notes and hum what you expect. Then press "Hear it" and compare.', score: one('treble', ns('C4 D4 E4 C4')), play: [60, 62, 64, 60] },
      { title: 'Follow the shape', body: 'When you match a sound to a page, check the direction first, then steps against leaps.', score: one('treble', ns('G4 E4 C4 G4')), play: [67, 64, 60, 67] } ] } ] },
  { id: 'instrument', title: 'On your instrument', lessons: [
    { id: 'transposing', title: 'Transposing instruments', blurb: 'Why your C is not their C', quiz: cfg(['concert']), practice: { label: 'Concert pitch drill', href: '#/play/concert' }, cards: [
      { title: 'Written and sounding', body: 'A trumpet player reads C and a B♭ comes out. That is why it is called a B♭ instrument: a written C sounds as its key.', score: one('treble', ns('C5 Bb4', 'h')), play: [70, 70] },
      { title: 'Why bother?', body: 'It lets a player swap between sizes, such as alto and tenor sax, and keep the same fingerings for the same written notes.', score: one('treble', ns('G4 A4 B4 C5')), play: [65, 67, 69, 70] },
      { title: 'Talking to the band', body: '"Concert B♭" means the sound, not the written note. On trumpet you play a written C; on alto sax, a written G.', score: one('treble', ns('C5 G4', 'h')), play: [70, 70] } ] },
    { id: 'valves', title: 'Brass valves', blurb: 'Three valves, every note', quiz: cfg(['valves'], { ins: 'trumpet' }), practice: { label: 'Valve drill', href: '#/play/valves' }, cards: [
      { title: 'Open notes', body: 'With no valves down, your lips choose between C, G, C, E and G. Those are your landmarks.', score: one('treble', ns('C4 G4 C5 E5')), valves: '0', play: [58, 65, 70, 74] },
      { title: 'What each valve does', body: 'Valve 2 lowers a half step, valve 1 a whole step, valve 3 a step and a half. Add them together to go lower.', score: one('treble', ns('F4', 'w')), valves: '1', play: [63] },
      { title: 'Combine them', body: 'Valves 1 and 2 together lower three half steps. From G that gives E.', score: one('treble', ns('E4', 'w')), valves: '12', play: [62] } ] },
    { id: 'slide', title: 'Trombone positions', blurb: 'Seven places to stop', quiz: cfg(['slide']), practice: { label: 'Slide drill', href: '#/play/slide' }, cards: [
      { title: 'First position', body: 'With the slide all the way in you get B♭, F, B♭, D and F.', score: one('bass', ns('Bb2 F3 Bb3 D4')), play: [46, 53, 58, 62] },
      { title: 'Each position is a half step', body: 'Move out one position and the note drops a half step. From B♭: A is 2nd, A♭ is 3rd, G is 4th.', score: one('bass', ns('Bb2 A2 Ab2 G2')), play: [46, 45, 44, 43] } ] },
    { id: 'bowed', title: 'Violin and viola: string and finger', blurb: 'Four landmarks, four fingers', quiz: cfg(['bowed'], { ins: 'strings' }), practice: { label: 'String and finger drill', href: '#/play/bowed' }, cards: [
      { title: 'Open strings', body: 'G, D, A and E. They sit five letters apart, so each is a space or line you can learn by sight.', score: one('treble', ns('G3 D4 A4 E5')), play: [55, 62, 69, 76] },
      { title: 'Letters are fingers', body: 'One letter above the open string is finger 1, two is finger 2, three is finger 3. Finger 4 matches the next open string.', score: one('treble', ns('D4 E4 F#4 G4')), play: [62, 64, 66, 67] } ] },
    { id: 'cello', title: 'Cello: string and finger', blurb: 'Half steps decide the finger', quiz: cfg(['bowed'], { ins: 'cello' }), practice: { label: 'String and finger drill', href: '#/play/bowed' }, cards: [
      { title: 'Open strings', body: 'C, G, D and A, an octave below the viola. Bottom C is two ledger lines below the staff.', score: one('bass', ns('C2 G2 D3 A3')), play: [36, 43, 50, 57] },
      { title: 'Fingers are a half step apart', body: 'In first position, finger 1 is a whole step above the open string, then each finger adds a half step. On D: E is 1, F is 2, F♯ is 3, G is 4.', score: one('bass', ns('D3 E3 F3 G3')), play: [50, 52, 53, 55] } ] },
    { id: 'bowing', title: 'Bow markings', blurb: 'Up, down and plucked', quiz: cfg(['bowing']), cards: [
      { title: 'Down bow', body: 'The square bracket means pull, starting near the hand. It is naturally heavier, so it often lands on beat 1.', score: sym('down') },
      { title: 'Up bow', body: 'The V means push, from the tip toward the hand. It suits pickups and crescendos.', score: sym('up') },
      { title: 'Slurs mean one bow', body: 'Every note under a slur is played in a single bow stroke.', score: sym('slur'), play: [67, 69, 71, 72] } ] },
    { id: 'terms-strings', title: 'Words string players meet', blurb: 'arco, pizz., con sordino', quiz: cfg(['terms', 'bowing'], { adaptive: false }), cards: [
      { title: 'Pluck and bow', body: 'Pizzicato (pizz.) means pluck. Keep plucking until you see arco, which means pick up the bow again.', score: one('treble', ns('G4 B4 D5 G5')), play: [67, 71, 74, 79] },
      { title: 'Mutes and sections', body: 'Con sordino: mute on. Senza sordino: mute off. Divisi: the section splits the notes between players.', score: one('treble', [{ keys: ns('B4 D5').map((n) => n.keys![0]), dur: 'w' }]), play: [71, 74], chord: true } ] },
    { id: 'breath', title: 'Breath and phrase', blurb: 'Where the line rests', quiz: cfg(['articulation', 'dynamics']), cards: [
      { title: 'Phrases are sentences', body: 'A long slur over several bars marks a phrase. Breathe where it ends, not in the middle.', score: sym('slur'), play: [67, 69, 71, 72] },
      { title: 'Plan the air', body: 'Before you play, find the long notes and crescendos. Breathe before you need to, so those have air behind them.', score: sym('cresc'), play: [67, 69, 71, 72] } ] } ] },
];
export const LESSONS = UNITS.flatMap((u) => u.lessons);
