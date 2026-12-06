/* ===== เพลง 8-bit + เสียงเอฟเฟกต์ (สร้างด้วย WebAudio ไม่ต้องมีไฟล์เสียง) ===== */
window.Sound = (() => {
  let ctx = null, master, musicGain, sfxGain, noiseBuf;
  let muted = window.SaveStore.get('lq_muted') === '1';
  let song = null, pendingSong = null, step = 0, nextTime = 0, timer = null;

  const SONGS = {
    map: { bpm: 112, lead: 'square', leadVol: 0.5,
      melody: [72,0,76,79, 77,76,74,0, 72,74,76,72, 69,0,67,0, 69,0,72,76, 74,72,71,74, 72,0,0,0, 79,77,76,74],
      bass:   [48,0,55,0, 52,0,55,0, 45,0,52,0, 48,0,52,0, 41,0,48,0, 45,0,48,0, 43,0,50,0, 47,0,50,0] },
    battle: { bpm: 140, lead: 'square', leadVol: 0.45,
      melody: [69,72,76,72, 74,72,71,69, 67,71,74,71, 72,71,69,67, 65,69,72,69, 71,69,68,64, 69,0,76,0, 74,72,71,68],
      bass:   [45,57,45,57, 45,57,45,57, 41,53,41,53, 41,53,41,53, 43,55,43,55, 43,55,43,55, 40,52,40,52, 40,52,40,52] },
    reward: { bpm: 96, lead: 'triangle', leadVol: 0.8,
      melody: [76,0,79,0, 84,0,83,81, 79,0,76,0, 77,79,81,0, 74,0,77,0, 81,0,79,77, 76,0,72,0, 74,76,79,0],
      bass:   [48,55,60,55, 48,55,60,55, 53,60,65,60, 53,60,65,60, 50,57,62,57, 50,57,62,57, 55,62,67,62, 55,62,67,62] }
  };

  const f = n => 440 * Math.pow(2, (n - 69) / 12);

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.12; musicGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.3; sfxGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (pendingSong) music(pendingSong);
  }

  function tone(freq, t, dur, type, out, vol = 1, slideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(t, dur, vol = 0.6) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = noiseBuf; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(g); g.connect(sfxGain); s.start(t); s.stop(t + dur);
  }

  function tick() {
    if (!song || !ctx) return;
    const s = SONGS[song], spb = 60 / s.bpm / 2;
    while (nextTime < ctx.currentTime + 0.15) {
      const i = step % s.melody.length;
      if (s.melody[i]) tone(f(s.melody[i]), nextTime, spb * 0.9, s.lead, musicGain, s.leadVol);
      if (s.bass[i]) tone(f(s.bass[i]), nextTime, spb * 0.8, 'triangle', musicGain, 0.9);
      if (i % 4 === 2 && song === 'battle') { const g = ctx.createGain(); g.gain.value = 0.25; g.connect(musicGain);
        const n = ctx.createBufferSource(); n.buffer = noiseBuf; const gg = ctx.createGain(); gg.gain.setValueAtTime(0.5, nextTime); gg.gain.exponentialRampToValueAtTime(0.001, nextTime + 0.05); n.connect(gg); gg.connect(musicGain); n.start(nextTime); n.stop(nextTime + 0.06); }
      nextTime += spb; step++;
    }
  }

  function music(name) {
    pendingSong = name;
    if (!ctx) return;
    if (song === name) return;
    song = name; step = 0; nextTime = ctx.currentTime + 0.05;
    clearInterval(timer); timer = setInterval(tick, 30);
  }
  function stopMusic() { song = null; pendingSong = null; clearInterval(timer); }

  const SFX = {
    click:  t => tone(880, t, 0.05, 'square', sfxGain, 0.4),
    select: t => { tone(660, t, 0.05, 'square', sfxGain, 0.4); tone(990, t + 0.05, 0.06, 'square', sfxGain, 0.4); },
    move:   t => tone(520, t, 0.09, 'triangle', sfxGain, 0.9, 380),
    capture:t => { noise(t, 0.12, 0.5); tone(420, t, 0.18, 'square', sfxGain, 0.5, 110); },
    check:  t => { tone(988, t, 0.08, 'square', sfxGain, 0.5); tone(988, t + 0.12, 0.08, 'square', sfxGain, 0.5); },
    hit:    t => { noise(t, 0.2, 0.7); tone(220, t, 0.25, 'sawtooth', sfxGain, 0.5, 50); },
    shoot:  t => tone(300, t, 0.2, 'square', sfxGain, 0.35, 1400),
    heal:   t => [72, 76, 79, 84].forEach((n, i) => tone(f(n), t + i * 0.07, 0.12, 'sine', sfxGain, 0.6)),
    shield: t => [67, 74, 79].forEach((n, i) => tone(f(n), t + i * 0.05, 0.15, 'triangle', sfxGain, 0.7)),
    energy: t => tone(700, t, 0.1, 'sine', sfxGain, 0.5, 1200),
    coin:   t => { tone(988, t, 0.08, 'square', sfxGain, 0.45); tone(1319, t + 0.08, 0.3, 'square', sfxGain, 0.45); },
    win:    t => [60, 64, 67, 72, 67, 72, 76].forEach((n, i) => tone(f(n + 12), t + i * 0.11, 0.2, 'square', sfxGain, 0.4)),
    lose:   t => [67, 63, 60, 55].forEach((n, i) => tone(f(n), t + i * 0.18, 0.28, 'triangle', sfxGain, 0.8)),
    error:  t => tone(160, t, 0.18, 'square', sfxGain, 0.4, 110),
    unlock: t => [76, 79, 83, 88, 91].forEach((n, i) => tone(f(n), t + i * 0.06, 0.12, 'square', sfxGain, 0.3)),
    blip:   t => tone(1200 + Math.random() * 300, t, 0.025, 'square', sfxGain, 0.12),
    page:   t => { noise(t, 0.08, 0.2); tone(600, t, 0.06, 'sine', sfxGain, 0.3, 900); }
  };
  function play(name) { if (!ctx || muted || !SFX[name]) return; SFX[name](ctx.currentTime + 0.01); }

  function setMuted(m, noSave) {
    muted = m; if (!noSave) window.SaveStore.set('lq_muted', m ? '1' : '0');
    if (master) master.gain.value = m ? 0 : 1;
  }
  return { init, music, stopMusic, play, setMuted, isMuted: () => muted };
})();
