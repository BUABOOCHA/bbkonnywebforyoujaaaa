/* ===== ฉากหลังโลกแฟนตาซี 8-bit (ท้องฟ้า, ดาว, ภูเขา, ปราสาท, เมฆลอย) ===== */
(() => {
  const cv = document.getElementById('bg');
  const ctx = cv.getContext('2d');
  let W = 240, H = 400, stars = [], clouds = [], mountains = [], mountains2 = [], sparkles = [];
  const SKY = ['#1d2b6b', '#2c3f8f', '#3f5fb3', '#6189d6', '#8fb6ec', '#b9d8f7', '#e3c8ec', '#fbc5dc', '#ffdbe8', '#fff1e2'];

  function cloudShape(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    const blobs = [];
    for (let i = 0; i < 5; i++) blobs.push([w * (0.15 + 0.7 * Math.random()), h * (0.45 + 0.2 * Math.random()), h * (0.25 + 0.25 * Math.random())]);
    blobs.push([w / 2, h * 0.65, h * 0.35]);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      let inside = false, edge = false;
      for (const [bx, by, br] of blobs) { const d = Math.hypot(xx - bx, yy - by); if (d < br) inside = true; if (d < br && d > br - 1.5) edge = true; }
      if (yy > h * 0.8) inside = false;
      if (!inside) continue;
      x.fillStyle = yy > h * 0.62 ? '#f7b6cf' : (edge && yy < h * 0.5 ? '#ffffff' : '#ffe6ef');
      x.fillRect(xx, yy, 1, 1);
    }
    return c;
  }

  function setup() {
    const ratio = innerHeight / innerWidth;
    W = innerWidth < 700 ? 180 : 320;
    H = Math.round(W * ratio);
    cv.width = W; cv.height = H;
    stars = Array.from({ length: Math.round(W * H / 500) }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.45, p: Math.random() * 6 }));
    clouds = Array.from({ length: 7 }, (_, i) => {
      const w = 30 + Math.random() * 40, h = Math.round(w * 0.45);
      return { img: cloudShape(Math.round(w), h), x: Math.random() * W, y: H * (0.15 + Math.random() * 0.6), v: 0.03 + Math.random() * 0.06 };
    });
    mountains = []; mountains2 = [];
    let m = H * 0.78, m2 = H * 0.84;
    for (let x = 0; x < W; x++) {
      m += (Math.random() - 0.5) * 2.2; m = Math.max(H * 0.68, Math.min(H * 0.85, m)); mountains.push(Math.round(m));
      m2 += (Math.random() - 0.5) * 1.5; m2 = Math.max(H * 0.8, Math.min(H * 0.9, m2)); mountains2.push(Math.round(m2));
    }
    sparkles = Array.from({ length: 14 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 0.05 + Math.random() * 0.1, heart: Math.random() < 0.5 }));
  }

  function castle(x0, base, s) {
    ctx.fillStyle = '#3a4c9a';
    const t = (x, w, h) => { ctx.fillRect(x0 + x * s, base - h * s, w * s, h * s); };
    t(0, 4, 14); t(4, 8, 9); t(12, 4, 18); t(16, 8, 9); t(24, 4, 14);
    for (const x of [0, 12, 24]) { ctx.fillRect(x0 + x * s, base - (x === 12 ? 20 : 16) * s, s, 2 * s); ctx.fillRect(x0 + (x + 3) * s, base - (x === 12 ? 20 : 16) * s, s, 2 * s); }
    ctx.fillStyle = '#ffd9a0';
    ctx.fillRect(x0 + 13 * s, base - 14 * s, 2 * s, 2 * s); ctx.fillRect(x0 + 1 * s, base - 10 * s, s, s); ctx.fillRect(x0 + 25 * s, base - 10 * s, s, s);
    ctx.fillStyle = '#ff7aa8'; ctx.fillRect(x0 + 13.5 * s, base - 24 * s, s, 4 * s); ctx.fillRect(x0 + 14.5 * s, base - 24 * s, 2 * s, 2 * s);
  }

  let t = 0, last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 50) return; last = now; t++;
    const band = H / SKY.length;
    SKY.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, Math.floor(i * band), W, Math.ceil(band) + 1); });
    // dithering ระหว่างแถบสี
    for (let i = 1; i < SKY.length; i++) {
      ctx.fillStyle = SKY[i - 1]; const y = Math.floor(i * band);
      for (let x = (i % 2); x < W; x += 2) ctx.fillRect(x, y, 1, 1);
    }
    for (const s of stars) { const a = (Math.sin(t * 0.1 + s.p) + 1) / 2; if (a > 0.3) { ctx.fillStyle = a > 0.85 ? '#ffffff' : '#ffe9f3'; ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1); if (a > 0.95) { ctx.fillRect(s.x - 1, s.y, 3, 1); ctx.fillRect(s.x, s.y - 1, 1, 3); } } }
    // พระจันทร์
    ctx.fillStyle = '#fff6d8'; const mx = Math.round(W * 0.8), my = Math.round(H * 0.1);
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36 && (x - 2) * (x - 2) + (y + 1) * (y + 1) > 18) ctx.fillRect(mx + x, my + y, 1, 1);
    // เมฆด้านหลัง
    for (const c of clouds) { c.x += c.v; if (c.x > W + 10) c.x = -c.img.width - 10; ctx.drawImage(c.img, Math.round(c.x), Math.round(c.y)); }
    // ภูเขา + ปราสาท
    ctx.fillStyle = '#7d95d8'; mountains.forEach((y, x) => ctx.fillRect(x, y, 1, H - y));
    castle(Math.round(W * 0.12), mountains[Math.round(W * 0.2)] + 2, W < 200 ? 1 : 2);
    ctx.fillStyle = '#5b72c0'; mountains2.forEach((y, x) => ctx.fillRect(x, y, 1, H - y));
    // ทะเลเมฆด้านล่าง
    ctx.fillStyle = '#fbd3e2';
    for (let x = 0; x < W; x++) { const y = Math.round(H * 0.9 + Math.sin(x * 0.15 + t * 0.05) * 2 + Math.sin(x * 0.05) * 3); ctx.fillRect(x, y, 1, H - y); }
    ctx.fillStyle = '#fff1e2';
    for (let x = 0; x < W; x++) { const y = Math.round(H * 0.94 + Math.sin(x * 0.2 - t * 0.04) * 2); ctx.fillRect(x, y, 1, H - y); }
    // ประกาย/หัวใจลอย
    for (const s of sparkles) {
      s.y -= s.v; if (s.y < -4) { s.y = H + 4; s.x = Math.random() * W; }
      ctx.fillStyle = s.heart ? '#ff8fb8' : '#ffffff';
      const x = Math.round(s.x), y = Math.round(s.y);
      if (s.heart) { ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 2, y, 1, 1); ctx.fillRect(x, y + 1, 3, 1); ctx.fillRect(x + 1, y + 2, 1, 1); }
      else { ctx.fillRect(x, y, 1, 1); }
    }
  }
  setup();
  addEventListener('resize', () => { clearTimeout(window.__bgR); window.__bgR = setTimeout(setup, 200); });
  requestAnimationFrame(frame);
})();
