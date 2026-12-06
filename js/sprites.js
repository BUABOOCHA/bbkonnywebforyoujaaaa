/* ===== Pixel art ทั้งหมดวาดด้วยโค้ด (ปีศาจหมู, เหรียญ, หัวใจ, เกาะลอยฟ้า) ===== */
window.Sprites = (() => {
  const mirror = rows => rows.map(r => r + r.split('').reverse().join(''));

  function draw(layers, W, H, scale = 4) {
    const c = document.createElement('canvas');
    c.width = W * scale; c.height = H * scale;
    const x = c.getContext('2d');
    for (const L of layers) {
      L.rows.forEach((row, y) => {
        for (let i = 0; i < row.length; i++) {
          const col = L.pal[row[i]];
          if (!col) continue;
          x.fillStyle = col;
          x.fillRect((i + (L.dx || 0)) * scale, (y + (L.dy || 0)) * scale, scale, scale);
        }
      });
    }
    return c;
  }
  const url = c => c.toDataURL();

  // ---------- ปีศาจหมู ----------
  const PIG = mirror([
    '........', '.h......', '.hh.....', '..hooooo', '.oplpppp', 'oplppppp', 'oppkwppp', 'oppkkppp',
    'opcppooo', 'opcponkn', 'oppponnn', 'oppppooo', '.opppppp', '..oooooo', '..opo...', '..ooo...'
  ]);
  const ACC = {
    K: mirror(['....y..y', '....yyyy', '....yryy', '....yyyy']),
    Q: mirror(['......r.', '......rr', '....y..r', '....yyyy']),
    R: mirror(['....s.s.', '....ssss', '....sdss', '....ssss']),
    B: mirror(['.......m', '......mm', '.....mmg', '.....mmm', '....mmmm']),
    N: ['..........rr....', '.........rr.....', '.....tttttt.....', '....tttttttt....', '....t.tttt.t....'],
    P: []
  };
  const PAL = {
    pink: { o: '#5a2340', p: '#f9a8c4', l: '#ffd9e8', n: '#ef7aa6', c: '#ff6f98', k: '#2b1020', w: '#ffffff', h: '#c2366b' },
    blue: { o: '#141c48', p: '#6f8fe0', l: '#b3c9f7', n: '#4c66b8', c: '#ff8fb8', k: '#0c1030', w: '#ffffff', h: '#ffcf5a' }
  };
  const ACC_PAL = { y: '#ffd65a', r: '#ff4f86', s: '#d8d2e8', d: '#9c94b8', m: '#fff6e8', g: '#6fb7ff', t: '#e2e6f2' };

  function piece(type, team) {
    const acc = ACC[type] || [];
    return url(draw([
      { rows: PIG, pal: PAL[team], dy: 2 },
      { rows: acc, pal: ACC_PAL, dy: 0 }
    ], 16, 18));
  }

  // ---------- หัวใจ ----------
  const HEART = mirror(['.oo.', 'olro', 'orrr', 'orrr', '.orr', '..or', '...o']);
  const heart = (empty) => url(draw([{ rows: HEART, pal: empty
    ? { o: '#7a6a8a', l: '#d9d2e6', r: '#b9b0cc' } : { o: '#6b1d3d', l: '#ffd0e0', r: '#ff5f94' } }], 8, 7, 4));

  // ---------- ปีก ----------
  const WING = ['oo........', 'owwo......', 'owwwwo....', '.owwwwwoo.', '..owwwwwwo', '..owwwwwo.', '...owwwo..', '....ooo...'];
  const wing = () => url(draw([{ rows: WING, pal: { o: '#c98aa8', w: '#fffaf2' } }], 10, 8, 6));

  // ---------- กุญแจล็อก ----------
  const LOCK = mirror(['..oo', '.o..', '.o..', 'oooo', 'oyyy', 'oyyk', 'oyyy', 'oooo']);
  const lock = () => url(draw([{ rows: LOCK, pal: { o: '#3b2142', y: '#ffd65a', k: '#3b2142' } }], 8, 8, 4));

  // ---------- เหรียญปีศาจหมู ----------
  function coin(piece = 'K', team = 'blue') {
    const size = 22;
    const rows = [];
    const R = size / 2 - 0.5;
    for (let y = 0; y < size; y++) {
      let row = '';
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - R, y - R);
        if (d > R + 0.5) row += '.';
        else if (d > R - 0.7) row += 'o';
        else if (d > R - 2) row += (x + y < size - 2 ? 'l' : 'd');
        else if (d > R - 2.4) row += 'y';
        else if (d > R - 3.2) row += 'd';
        else row += 'i';
      }
      rows.push(row);
    }
    const c = draw([{ rows, pal: { o: '#7a4a10', l: '#fff0a0', d: '#d9962a', y: '#ffcc3d', i: '#fff3d6' } }], size, size, 4);
    // วาดหมากปีศาจหมูตรงกลางเหรียญ
    const pc = draw([{ rows: PIG, pal: PAL[team] || PAL.blue, dy: 2 }, { rows: ACC[piece] || [], pal: ACC_PAL }], 16, 18, 3);
    c.getContext('2d').drawImage(pc, (size * 4 - 45) / 2, (size * 4 - 51) / 2 + 1, 45, 51);
    return url(c);
  }

  // ---------- เกาะลอยฟ้า ----------
  function island(seed = 1, glow = false) {
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const W = 40, H = 28, rows = [];
    for (let y = 0; y < H; y++) {
      let row = '';
      for (let x = 0; x < W; x++) {
        const cx = x - W / 2 + 0.5;
        let ch = '.';
        // ส่วนหญ้าด้านบน (วงรี)
        const top = (cx * cx) / (19 * 19) + ((y - 7) * (y - 7)) / (4.5 * 4.5);
        if (y >= 3 && y <= 11 && top <= 1) ch = y <= 5 ? 'L' : (y <= 8 ? 'G' : 'g');
        // ส่วนหินด้านล่าง (สามเหลี่ยม)
        const halfW = 18 * (1 - (y - 9) / 19);
        if (y > 8 && Math.abs(cx) <= halfW) {
          if (ch === '.' || y > 10) ch = (Math.abs(cx) > halfW - 1.5) ? 'D' : (((x + y) % 5 === 0 || rnd() < 0.08) ? 'D' : (y % 4 === 0 ? 'b' : 'B'));
        }
        if (y === 9 && ch !== '.' && rnd() < 0.5) ch = 'g';
        row += ch;
      }
      rows.push(row);
    }
    // คริสตัล
    const cr = [[8, 1], [30, 0]];
    for (const [cx, cy] of cr) {
      for (let k = 0; k < 6; k++) {
        const r = rows[cy + k].split('');
        const w = k < 2 ? 1 : 2;
        for (let i = -w + 1; i <= w - 1 + (k > 1 ? 1 : 0); i++) r[cx + i] = i <= 0 ? 'C' : 'c';
        rows[cy + k] = r.join('');
      }
    }
    return url(draw([{ rows, pal: {
      L: '#fff4e0', G: '#ffd1e3', g: '#f2a7c6', B: '#8fb4ec', b: '#7da3e0', D: '#4f6bb5',
      C: glow ? '#ffffff' : '#dff3ff', c: '#9fd6ff' } }], W, H, 4));
  }

  return { piece, heart, wing, lock, coin, island, draw, mirror };
})();
