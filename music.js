// A tiny lo-fi radio, made with the Web Audio API.
// No audio files needed: each "track" is just a chord loop
// played as soft arpeggios over a warm pad.

const Radio = (() => {
  const TRACKS = [
    { name: "strawberry rain", bpm: 72, chords: [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]] },
    { name: "mochi nap",       bpm: 64, chords: [[65, 69, 72, 76], [64, 67, 71, 74], [62, 65, 69, 72], [60, 64, 67, 70]] },
    { name: "late night tea",  bpm: 80, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62]] },
  ];

  let ctx, master, filter;
  let index = 0;
  let playing = false;
  let step = 0;
  let nextTime = 0;
  let timer = null;

  const freq = midi => 440 * Math.pow(2, (midi - 69) / 12);

  function setup() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1800;
    master = ctx.createGain();
    master.gain.value = 0.18;
    filter.connect(master).connect(ctx.destination);
  }

  function note(midi, start, length, type, volume) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq(midi);
    // a little detune makes it feel less "perfect"
    osc.detune.value = (Math.random() - 0.5) * 12;
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(volume, start + 0.03);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(amp).connect(filter);
    osc.start(start);
    osc.stop(start + length + 0.05);
  }

  // 8 steps per bar; one chord per bar
  function schedule() {
    const track = TRACKS[index];
    const stepLen = 60 / track.bpm / 2;

    while (nextTime < ctx.currentTime + 0.2) {
      const chord = track.chords[Math.floor(step / 8) % track.chords.length];
      const pos = step % 8;

      if (pos === 0) {
        chord.forEach(m => note(m - 12, nextTime, stepLen * 8, "sine", 0.06));
        note(chord[0] - 24, nextTime, stepLen * 4, "triangle", 0.12);
      }
      // skip some steps so the melody breathes
      if (pos !== 3 && pos !== 7) {
        const pick = [0, 2, 1, 3, 2, 0, 3, 1][pos];
        note(chord[pick] + 12, nextTime, stepLen * 1.8, "triangle", 0.05);
      }

      nextTime += stepLen;
      step++;
    }
  }

  function play() {
    if (!ctx) setup();
    ctx.resume();
    playing = true;
    step = 0;
    nextTime = ctx.currentTime + 0.05;
    timer = setInterval(schedule, 50);
  }

  function pause() {
    playing = false;
    clearInterval(timer);
  }

  function skip(dir) {
    index = (index + dir + TRACKS.length) % TRACKS.length;
    if (playing) { pause(); play(); }
    return TRACKS[index].name;
  }

  return {
    toggle() { playing ? pause() : play(); return playing; },
    next: () => skip(1),
    prev: () => skip(-1),
    get name() { return TRACKS[index].name; },
  };
})();
