import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

// The app's sound effects.
export type SoundName = 'click' | 'flip' | 'open' | 'submit' | 'correct' | 'success' | 'star1' | 'star2' | 'star3' | 'fanfare' | 'wrong' | 'error';

const SOURCES: Record<SoundName, number> = {
  click: require('../../assets/audio/sfx/click.wav'),
  flip: require('../../assets/audio/sfx/flip.wav'),
  open: require('../../assets/audio/sfx/open.wav'),
  submit: require('../../assets/audio/sfx/submit.wav'),
  correct: require('../../assets/audio/sfx/correct.wav'),
  success: require('../../assets/audio/sfx/success.wav'),
  star1: require('../../assets/audio/sfx/star1.wav'),
  star2: require('../../assets/audio/sfx/star2.wav'),
  star3: require('../../assets/audio/sfx/star3.wav'),
  fanfare: require('../../assets/audio/sfx/fanfare.wav'),
  wrong: require('../../assets/audio/sfx/wrong.wav'),
  error: require('../../assets/audio/sfx/error.wav'),
};

// How long each sound rings, and how much it matters. While a sound rings, a
// less important one is dropped (an "open" can't cut off a success chime); an
// equal or more important one stops it, so two sounds never overlap.
// `voices` gives a rapid-fire sound several players, so a quick run of clicks
// never waits for the previous one to rewind.
const SPEC: Record<SoundName, { ms: number; rank: number; voices?: number }> = {
  click: { ms: 40, rank: 1, voices: 3 },
  flip: { ms: 300, rank: 1 },
  open: { ms: 320, rank: 2 },
  submit: { ms: 450, rank: 2 },
  correct: { ms: 600, rank: 3 },
  wrong: { ms: 600, rank: 3 },
  error: { ms: 360, rank: 4 },
  success: { ms: 1100, rank: 4 },
  // Stars land one after another; each new star takes over from the last.
  star1: { ms: 580, rank: 3 },
  star2: { ms: 580, rank: 3 },
  star3: { ms: 580, rank: 3 },
  fanfare: { ms: 1500, rank: 4 },
};

const players = new Map<SoundName, { voices: AudioPlayer[]; next: number }>();
let current: { name: SoundName; at: number } | null = null;
// Play count per player, so a pending rewind skips a player that was replayed.
const plays = new WeakMap<AudioPlayer, number>();

function warn(err: unknown) {
  if (__DEV__) console.warn('[sounds]', err);
}

// Players are made once and reused for the life of the app, so a sound never
// reloads its file.
function load() {
  for (const name of Object.keys(SOURCES) as SoundName[]) {
    if (players.has(name)) continue;
    const voices = Array.from({ length: SPEC[name].voices ?? 1 }, () => {
      const player = createAudioPlayer(SOURCES[name]);
      player.volume = 1;
      return player;
    });
    players.set(name, { voices, next: 0 });
  }
}

function init() {
  // Respect the silent switch, and mix with music instead of pausing it.
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(warn);
  try {
    load();
  } catch (err) {
    warn(err);
  }
}

/** Plays a sound effect. Safe to call anywhere: it never throws or blocks. */
export function playSound(name: SoundName) {
  try {
    const now = Date.now();
    if (current && now < current.at + SPEC[current.name].ms) {
      // The same sound twice in a row (a double-fired handler) plays once.
      if (current.name === name && now < current.at + Math.min(60, SPEC[name].ms)) return;
      if (SPEC[name].rank < SPEC[current.name].rank) return;
      if (current.name !== name) players.get(current.name)?.voices.forEach((p) => p.pause());
    }
    const set = players.get(name);
    if (!set) return;
    const player = set.voices[set.next];
    set.next = (set.next + 1) % set.voices.length;
    // Normally already rewound (below); this only covers a replay mid-sound.
    if (player.currentTime > 0) player.seekTo(0).catch(warn);
    player.play();
    current = { name, at: now };
    // Rewind as soon as it finishes, so the next play starts instantly
    // instead of waiting on a seek.
    const play = (plays.get(player) ?? 0) + 1;
    plays.set(player, play);
    setTimeout(() => {
      if (plays.get(player) !== play) return; // replayed since; leave it running
      player.pause();
      player.seekTo(0).catch(warn);
    }, SPEC[name].ms + 30);
  } catch (err) {
    warn(err);
  }
}

init();
