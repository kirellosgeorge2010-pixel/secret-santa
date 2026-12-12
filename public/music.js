(function () {
  const NOTE_MAP = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0,
    Gs4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
    C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46,
    Fs5: 739.99, G5: 783.99, A5: 880.0,
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  };

  // Each item: [melodyNote, bassNote, beats]
  const SONGS = [
    {
      title: 'Jingle Bells',
      tempoMs: 260,
      notes: [
        ['E5', 'C3', 1], ['E5', null, 1], ['E5', 'G3', 2],
        ['E5', 'C3', 1], ['E5', null, 1], ['E5', 'G3', 2],
        ['E5', 'C3', 1], ['G5', null, 1], ['C5', 'E3', 1.5], ['D5', null, 0.5],
        ['E5', 'C3', 4],
        ['F5', 'F3', 1], ['F5', null, 1], ['F5', 'C3', 1.5], ['F5', null, 0.5],
        ['F5', 'F3', 1], ['E5', null, 1], ['E5', 'C3', 1], ['E5', null, 0.5], ['E5', null, 0.5],
        ['E5', 'G3', 1], ['D5', null, 1], ['D5', 'D3', 1], ['E5', null, 1],
        ['D5', 'G3', 2], ['G5', 'G3', 2],
        ['E5', 'C3', 1], ['E5', null, 1], ['E5', 'G3', 2],
        ['E5', 'C3', 1], ['E5', null, 1], ['E5', 'G3', 2],
        ['E5', 'C3', 1], ['G5', null, 1], ['C5', 'E3', 1.5], ['D5', null, 0.5],
        ['E5', 'C3', 4],
        ['F5', 'F3', 1], ['F5', null, 1], ['F5', 'C3', 1.5], ['F5', null, 0.5],
        ['F5', 'F3', 1], ['E5', null, 1], ['E5', 'C3', 1], ['E5', null, 0.5], ['E5', null, 0.5],
        ['G5', 'G3', 1], ['G5', null, 1], ['F5', 'G3', 1], ['D5', null, 1],
        ['C5', 'C3', 4],
      ],
    },
    {
      title: 'We Wish You a Merry Christmas',
      tempoMs: 300,
      notes: [
        ['G4', 'C3', 1],
        ['C5', 'C3', 1], ['C5', null, 0.5], ['D5', null, 0.5], ['C5', 'E3', 0.5], ['B4', null, 0.5],
        ['A4', 'F3', 1], ['A4', null, 1], ['A4', 'F3', 1],
        ['D5', 'G3', 1], ['D5', null, 0.5], ['E5', null, 0.5], ['D5', 'B3', 0.5], ['C5', null, 0.5],
        ['B4', 'G3', 1], ['G4', null, 1], ['G4', 'G3', 1],
        ['E5', 'A3', 1], ['E5', null, 0.5], ['F5', null, 0.5], ['E5', 'C3', 0.5], ['D5', null, 0.5],
        ['C5', 'F3', 1], ['A4', null, 1], ['G4', 'C3', 0.5], ['G4', null, 0.5],
        ['A4', 'F3', 1], ['D5', 'G3', 1], ['B4', 'G3', 1],
        ['C5', 'C3', 3],
      ],
    },
    {
      title: 'Deck the Halls',
      tempoMs: 260,
      notes: [
        ['G5', 'C3', 1.5], ['F5', null, 0.5], ['E5', 'E3', 1], ['D5', null, 1],
        ['C5', 'C3', 1], ['D5', 'G3', 1], ['E5', 'C3', 1], ['C5', null, 1],
        ['D5', 'G3', 0.5], ['E5', null, 0.5], ['F5', null, 0.5], ['D5', null, 0.5],
        ['E5', 'C3', 1.5], ['D5', null, 0.5], ['C5', 'G3', 1], ['B4', null, 1],
        ['C5', 'C3', 3], [null, null, 1],
      ],
    },
  ];

  let ctx = null;
  let masterGain = null;
  let isPlaying = false;
  let userMuted = false;
  let songIdx = 0;
  let noteIdx = 0;
  let timerId = null;
  const listeners = new Set();

  function notify() {
    const state = {
      isPlaying,
      userMuted,
      songTitle: SONGS[songIdx].title,
      needsGesture: !userMuted && !isPlaying,
    };
    listeners.forEach((fn) => fn(state));
  }

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.22;
      masterGain.connect(ctx.destination);
    }
    return ctx;
  }

  function playBell(freq, durationSec, volume = 0.28) {
    if (!ctx || !masterGain || !freq) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const noteGain = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.22, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);

    osc1.connect(noteGain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(noteGain);
    noteGain.connect(masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.03);
    osc2.stop(now + durationSec + 0.03);
  }

  function playBass(freq, durationSec) {
    if (!ctx || !masterGain || !freq) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  function playSleighShake() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(5800, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    source.start(now);
  }

  function scheduleNext() {
    if (!isPlaying) return;
    const song = SONGS[songIdx];
    const [melody, bass, beats] = song.notes[noteIdx];
    const stepMs = song.tempoMs * beats;
    const durationSec = Math.max(0.22, (stepMs / 1000) * 1.15);

    if (melody && NOTE_MAP[melody]) {
      playBell(NOTE_MAP[melody], durationSec, 0.26);
    }
    if (bass && NOTE_MAP[bass]) {
      playBass(NOTE_MAP[bass], durationSec * 1.3);
      playSleighShake();
    }

    noteIdx += 1;
    if (noteIdx >= song.notes.length) {
      noteIdx = 0;
      songIdx = (songIdx + 1) % SONGS.length;
      notify();
    }

    timerId = window.setTimeout(scheduleNext, stepMs);
  }

  async function start() {
    if (userMuted) return false;
    const audioCtx = ensureContext();
    if (!audioCtx) return false;

    if (audioCtx.state === 'suspended') {
      try {
        await audioCtx.resume();
      } catch {
        notify();
        return false;
      }
    }

    if (audioCtx.state !== 'running') {
      notify();
      return false;
    }

    if (!isPlaying) {
      isPlaying = true;
      notify();
      scheduleNext();
    }
    return true;
  }

  function stop() {
    isPlaying = false;
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    notify();
  }

  function toggle() {
    if (isPlaying) {
      userMuted = true;
      stop();
    } else {
      userMuted = false;
      start();
    }
  }

  function nextSong() {
    songIdx = (songIdx + 1) % SONGS.length;
    noteIdx = 0;
    if (isPlaying) {
      if (timerId) window.clearTimeout(timerId);
      scheduleNext();
    }
    notify();
  }

  function playSpinTick() {
    if (userMuted) return;
    const audioCtx = ensureContext();
    if (!audioCtx || audioCtx.state !== 'running') return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.035);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  function playRevealFanfare() {
    if (userMuted) return;
    const audioCtx = ensureContext();
    if (!audioCtx || audioCtx.state !== 'running') return;
    const chord = [NOTE_MAP.C5, NOTE_MAP.E5, NOTE_MAP.G5, NOTE_MAP.C5 * 2];
    chord.forEach((freq, idx) => {
      window.setTimeout(() => {
        playBell(freq, 0.75, 0.3);
      }, idx * 90);
    });
  }

  // Attempt immediate autoplay on open, and gracefully start on first gesture if browser blocks autoplay
  function onFirstGesture(e) {
    if (e && e.target && e.target.closest && e.target.closest('#music-toggle-btn, #music-next-btn, #footer-music-btn')) {
      return;
    }
    if (!userMuted && !isPlaying) {
      start();
    }
  }

  ['pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
    window.addEventListener(evt, onFirstGesture, { once: false, passive: true });
  });

  window.addEventListener('DOMContentLoaded', () => {
    start();
  });

  window.ChristmasMusic = {
    start,
    stop,
    toggle,
    nextSong,
    playSpinTick,
    playRevealFanfare,
    subscribe(fn) {
      listeners.add(fn);
      notify();
      return () => listeners.delete(fn);
    },
  };
})();
