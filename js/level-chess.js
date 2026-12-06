/* ===== ด่าน: หมากรุกปีศาจหมู + ระบบต่อสู้แบบ TFT ===== */
window.LevelTypes = window.LevelTypes || {};
window.LevelTypes.chess = {
  start(root, api) {
    const C = api.cfg, L = C.chessLines, lvl = api.level;
    const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fill = t => String(t).replace(/\{me\}/g, C.myName).replace(/\{name\}/g, C.partnerName);
    const rand = a => fill(a[Math.floor(Math.random() * a.length)]);
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const ENERGY_MAX = 10;
    const VAL_E = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
    const SKILLS = [
      { id: 'punch',  name: 'หมัดหมู',   icon: '👊', cost: 2, desc: 'ตี 1 ❤' },
      { id: 'beam',   name: 'ลำแสงรัก',  icon: '💘', cost: 5, desc: 'ตี 3 ❤' },
      { id: 'shield', name: 'โล่สายไหม', icon: '🛡️', cost: 3, desc: 'กัน 1 ครั้ง' },
      { id: 'heal',   name: 'จุ๊บฮีล',    icon: '💋', cost: 3, desc: '+1 ❤' }
    ];

    const IMG = {};
    for (const t of 'PNBRQK') { IMG[t] = Sprites.piece(t, 'blue'); IMG[t.toLowerCase()] = Sprites.piece(t, 'pink'); }
    const HEART = Sprites.heart(false), HEART_E = Sprites.heart(true);

    let s, sel = -1, selMoves = [], last = null, busy = false, over = false;
    let pHP, aiHP, pMax = lvl.hearts || 5, aiMax = lvl.enemyHearts || 8;
    let pEn = 0, aiEn = 0, pShield = false, ply = 0, idleT = null, alive = true;
    let capByP = [], capByAI = [];

    root.innerHTML = `
      <div class="chess">
        <div class="arena pixel-box">
          <div class="champ p">
            <div class="champ-name">${esc(C.partnerName)}</div>
            <div class="champ-body"><img src="${IMG.K}" alt=""><div class="shield-fx"></div></div>
            <div class="hearts"></div>
            <div class="energy"><div class="en-bar"></div><span class="en-num">0</span></div>
          </div>
          <div class="vs">VS</div>
          <div class="champ ai">
            <div class="champ-name">${esc(C.myName)}</div>
            <div class="champ-body"><img src="${IMG.k}" alt=""></div>
            <div class="hearts"></div>
            <div class="energy"><div class="en-bar"></div><span class="en-num">0</span></div>
          </div>
          <div class="arena-fx"></div>
        </div>
        <div class="talk"><img class="talk-ava" src="${IMG.k}" alt=""><div class="bubble"><span class="talk-txt"></span></div></div>
        <div class="board-wrap"><div class="board"></div><div class="board-fx"></div></div>
        <div class="skills"></div>
        <div class="chess-foot">
          <button class="btn small ghost" data-act="exit">⟵ แผนที่</button>
          <div class="turn-ind"></div>
          <div class="trays"><div class="tray tray-p"></div><div class="tray tray-ai"></div></div>
        </div>
      </div>`;
    const $ = q => root.querySelector(q);
    const boardEl = $('.board'), fxEl = $('.board-fx');
    const champP = $('.champ.p'), champAI = $('.champ.ai');

    // ---------- กระดาน ----------
    const sqEls = [];
    for (let i = 0; i < 64; i++) {
      const d = document.createElement('div');
      d.className = 'sq ' + (((i >> 3) + (i & 7)) % 2 ? 'dark' : 'light');
      d.dataset.i = i;
      if ((i & 7) === 0) d.insertAdjacentHTML('beforeend', `<span class="coord r">${8 - (i >> 3)}</span>`);
      if ((i >> 3) === 7) d.insertAdjacentHTML('beforeend', `<span class="coord f">${'abcdefgh'[i & 7]}</span>`);
      boardEl.appendChild(d); sqEls.push(d);
    }
    boardEl.addEventListener('click', e => { const sq = e.target.closest('.sq'); if (sq) onSquare(+sq.dataset.i); });

    function render() {
      const checkSq = Chess.inCheck(s) ? s.b.indexOf(s.turn === 'w' ? 'K' : 'k') : -1;
      sqEls.forEach((d, i) => {
        d.querySelectorAll('img,.dot').forEach(n => n.remove());
        d.classList.toggle('sel', i === sel);
        d.classList.toggle('last', !!last && (i === last.from || i === last.to));
        d.classList.toggle('check', i === checkSq);
        const p = s.b[i];
        if (p) { const im = document.createElement('img'); im.src = IMG[p]; im.className = 'pc' + (p.toUpperCase() === 'P' ? ' pawn' : ''); im.draggable = false; d.appendChild(im); }
        const mv = selMoves.find(m => m.to === i);
        if (mv) d.insertAdjacentHTML('beforeend', `<span class="dot ${mv.cap ? 'cap' : ''}"></span>`);
      });
    }

    function renderHUD() {
      const hearts = (el, hp, max) => { el.innerHTML = Array.from({ length: max }, (_, i) => `<img src="${i < hp ? HEART : HEART_E}" alt="">`).join(''); };
      hearts(champP.querySelector('.hearts'), pHP, pMax);
      hearts(champAI.querySelector('.hearts'), aiHP, aiMax);
      const en = (el, v) => { el.querySelector('.en-bar').style.width = (v / ENERGY_MAX * 100) + '%'; el.querySelector('.en-num').textContent = '⚡' + v; };
      en(champP, pEn); en(champAI, aiEn);
      champP.querySelector('.shield-fx').classList.toggle('on', pShield);
      $('.skills').innerHTML = SKILLS.map(k => `
        <button class="skill" data-skill="${k.id}" ${(pEn < k.cost || busy || over || s.turn !== 'w') ? 'disabled' : ''}>
          <span class="sk-icon">${k.icon}</span><span class="sk-name">${k.name}</span><span class="sk-cost">⚡${k.cost} · ${k.desc}</span>
        </button>`).join('');
      $('.turn-ind').textContent = over ? 'จบเกม' : (s.turn === 'w' ? '💙 ตาของ' + C.partnerName : '💗 ' + C.myName + 'กำลังคิด...');
      $('.tray-p').innerHTML = capByP.map(p => `<img src="${IMG[p]}" alt="">`).join('');
      $('.tray-ai').innerHTML = capByAI.map(p => `<img src="${IMG[p]}" alt="">`).join('');
    }

    // ---------- บทพูด ----------
    let typeT = null;
    function say(text) {
      if (!text) return;
      const el = $('.talk-txt'); clearInterval(typeT);
      el.textContent = ''; let i = 0; const chars = Array.from(text);
      $('.talk').classList.remove('pop'); void $('.talk').offsetWidth; $('.talk').classList.add('pop');
      typeT = setInterval(() => { el.textContent += chars[i] || ''; if (i % 2 === 0) Sound.play('blip'); if (++i >= chars.length) clearInterval(typeT); }, 35);
    }
    function resetIdle() {
      clearTimeout(idleT);
      idleT = setTimeout(() => { if (alive && !over && s.turn === 'w' && !busy) { say(rand(L.idle)); resetIdle(); } }, 25000);
    }

    // ---------- เอฟเฟกต์ ----------
    function floatText(parent, text, cls, x, y) {
      const f = document.createElement('div'); f.className = 'float-txt ' + (cls || ''); f.textContent = text;
      f.style.left = x + 'px'; f.style.top = y + 'px'; parent.appendChild(f); setTimeout(() => f.remove(), 1100);
    }
    function burst(sqIdx, color) {
      const r = sqEls[sqIdx].getBoundingClientRect(), br = boardEl.getBoundingClientRect();
      for (let k = 0; k < 10; k++) {
        const p = document.createElement('div'); p.className = 'particle'; p.style.background = color;
        p.style.left = (r.left - br.left + r.width / 2) + 'px'; p.style.top = (r.top - br.top + r.height / 2) + 'px';
        const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 30;
        p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d + 'px');
        fxEl.appendChild(p); setTimeout(() => p.remove(), 600);
      }
    }
    function animateMove(m) {
      return new Promise(res => {
        const a = sqEls[m.from].getBoundingClientRect(), b = sqEls[m.to].getBoundingClientRect(), br = boardEl.getBoundingClientRect();
        const im = sqEls[m.from].querySelector('img.pc');
        if (!im) return res();
        const ghost = im.cloneNode(); ghost.className = 'ghost-pc' + (m.piece.toUpperCase() === 'P' ? ' pawn' : '');
        ghost.style.width = a.width + 'px'; ghost.style.height = a.height + 'px';
        ghost.style.left = (a.left - br.left) + 'px'; ghost.style.top = (a.top - br.top) + 'px';
        fxEl.appendChild(ghost); im.style.visibility = 'hidden';
        requestAnimationFrame(() => { ghost.style.transform = `translate(${b.left - a.left}px, ${b.top - a.top}px)`; });
        setTimeout(() => { ghost.remove(); res(); }, 230);
      });
    }
    async function attackFx(from, dmg, icon) { // from: 'p' | 'ai'
      const att = from === 'p' ? champP : champAI, def = from === 'p' ? champAI : champP;
      const arena = $('.arena'), afx = $('.arena-fx'), ar = arena.getBoundingClientRect();
      const ra = att.querySelector('.champ-body').getBoundingClientRect(), rd = def.querySelector('.champ-body').getBoundingClientRect();
      att.classList.add(from === 'p' ? 'lunge-r' : 'lunge-l'); Sound.play('shoot');
      const pr = document.createElement('div'); pr.className = 'proj'; pr.textContent = icon;
      pr.style.left = (ra.left - ar.left + ra.width / 2) + 'px'; pr.style.top = (ra.top - ar.top + ra.height / 2) + 'px';
      afx.appendChild(pr);
      requestAnimationFrame(() => { pr.style.transform = `translate(${rd.left - ra.left}px, ${rd.top - ra.top}px) scale(1.4)`; });
      await wait(380);
      pr.remove(); att.classList.remove('lunge-r', 'lunge-l');
      def.classList.add('hurt'); Sound.play('hit');
      floatText(afx, dmg > 0 ? `-${dmg}❤` : 'BLOCK!', dmg > 0 ? 'dmg' : 'blk', rd.left - ar.left + rd.width / 2, rd.top - ar.top);
      await wait(400); def.classList.remove('hurt');
    }

    // ---------- ระบบพลังงาน & สกิล ----------
    function gainEnergy(who, piece, sqIdx) {
      const v = VAL_E[piece.toUpperCase()] || 0;
      if (who === 'p') pEn = Math.min(ENERGY_MAX, pEn + v); else aiEn = Math.min(ENERGY_MAX, aiEn + v);
      const r = sqEls[sqIdx].getBoundingClientRect(), br = boardEl.getBoundingClientRect();
      floatText(fxEl, `+${v}⚡`, who === 'p' ? 'en-p' : 'en-ai', r.left - br.left + r.width / 2, r.top - br.top);
      Sound.play('energy');
    }
    root.addEventListener('click', async e => {
      const b = e.target.closest('[data-skill]');
      if (b && !b.disabled) useSkill(b.dataset.skill);
      if (e.target.closest('[data-act="exit"]')) {
        Sound.play('click');
        if (over) { destroy(); return api.onExit(); }
        api.modal(`<div class="end-card"><div class="end-title">ออกจากด่าน?</div><p>บันทึกตานี้ไว้ให้แล้ว กลับมาเล่นต่อได้นะ 💾</p>
          <button class="btn" data-modal="stay">เล่นต่อ</button><button class="btn ghost" data-modal="exit">ออก</button></div>`,
          a => { if (a === 'exit') { destroy(); api.onExit(); } });
      }
    });
    async function useSkill(id) {
      const k = SKILLS.find(x => x.id === id);
      if (!k || pEn < k.cost || busy || over || s.turn !== 'w') return;
      busy = true; pEn -= k.cost; resetIdle(); renderHUD();
      if (id === 'punch' || id === 'beam') {
        const dmg = id === 'punch' ? 1 : 3;
        await attackFx('p', dmg, k.icon);
        aiHP = Math.max(0, aiHP - dmg);
        say(rand(L.playerSkill));
      } else if (id === 'heal') {
        pHP = Math.min(pMax, pHP + 1); Sound.play('heal');
        champP.classList.add('healed'); setTimeout(() => champP.classList.remove('healed'), 700);
        say(rand(L.playerHeal));
      } else if (id === 'shield') {
        pShield = true; Sound.play('shield'); say(rand(L.playerShield));
      }
      busy = false; renderHUD();
      if (aiHP <= 0) return finish('win', 'hp');
      checkpoint();
    }
    async function aiUseSkill() {
      if (aiEn < 3 || over) return;
      // ใจดีกับแฟน: ถ้าแฟนเหลือเลือดน้อยจะลังเลบ่อยๆ
      if (pHP <= 1 && Math.random() < 0.65) return;
      if (pHP <= 2 && Math.random() < 0.35) return;
      const big = aiEn >= 6 && pHP > 2;
      aiEn -= big ? 6 : 3; renderHUD();
      say(rand(L.aiSkill)); await wait(600);
      if (pShield) {
        pShield = false; await attackFx('ai', 0, big ? '💥' : '🐽'); say(rand(L.blocked));
      } else {
        const dmg = big ? 2 : 1;
        await attackFx('ai', dmg, big ? '💥' : '🐽');
        pHP = Math.max(0, pHP - dmg);
      }
      renderHUD();
      if (pHP <= 0) await finish('lose', 'hp');
    }

    // ---------- การเดิน ----------
    function onSquare(i) {
      if (busy || over || s.turn !== 'w') return;
      Sound.init();
      const p = s.b[i];
      const mv = selMoves.find(m => m.to === i);
      if (mv) { sel = -1; selMoves = []; playerMove(mv); return; }
      if (p && Chess.colorOf(p) === 'w') {
        sel = i; selMoves = Chess.legal(s).filter(m => m.from === i);
        Sound.play(selMoves.length ? 'select' : 'error');
      } else { sel = -1; selMoves = []; }
      render();
    }

    async function doMove(m, who) {
      await animateMove(m);
      s = Chess.make(s, m); last = m; ply++;
      if (m.cap) {
        Sound.play('capture'); burst(m.to, who === 'p' ? '#6f8fe0' : '#ff7aa8');
        (who === 'p' ? capByP : capByAI).push(m.cap);
        gainEnergy(who, m.cap, m.to);
      } else Sound.play('move');
      render();
      const check = Chess.inCheck(s);
      if (check) Sound.play('check');
      renderHUD();
      return check;
    }

    async function playerMove(m) {
      busy = true; resetIdle();
      const check = await doMove(m, 'p');
      if (check) { pEn = Math.min(ENERGY_MAX, pEn + 1); }
      const st = Chess.status(s);
      if (st === 'mate') return finish('win', 'mate');
      if (st !== 'play') return finish('draw');
      if (check) say(rand(L.playerCheck));
      else if (m.cap) say(rand(VAL_E[m.cap.toUpperCase()] >= 5 ? L.playerBigCapture : L.playerCapture));
      renderHUD();
      await aiTurn();
    }

    function difficulty() {
      const adv = -Chess.material(s.b); // บวก = AI ได้เปรียบ
      // ปกติคิดตื้น (ระดับกลาง) จะคิดลึกขึ้นเฉพาะตอนแฟนนำเยอะ เพื่อให้เกมยังสนุก
      let blunder = 0.33, depth = adv < -300 ? 2 : adv > 150 ? 0 : 1;
      if (adv > 150) blunder = 0.5;
      if (adv > 600) blunder = 0.65;
      if (adv < -600) blunder = 0.2;
      if (pHP <= 2) blunder += 0.15;
      if (ply < 16) blunder += 0.07;
      return { depth, noise: 45, blunder: Math.min(0.8, blunder), wild: adv > 150, mercy: ply < 80 ? 0.6 : 0.25 };
    }

    async function aiTurn() {
      busy = true; renderHUD();
      if (Math.random() < 0.3) say(rand(L.thinking));
      await wait(450 + Math.random() * 600);
      if (!alive) return;
      const m = Chess.bestMove(s, difficulty());
      if (!m) return;
      const check = await doMove(m, 'ai');
      const st = Chess.status(s);
      if (st === 'mate') return finish('lose', 'mate');
      if (st !== 'play') return finish('draw');
      if (check) say(rand(L.aiCheck));
      else if (m.cap) say(rand(L.aiCapture));
      else if (m.blunder && Math.random() < 0.25) say(rand(L.blunder));
      await wait(250);
      await aiUseSkill();
      if (over) return;
      busy = false; renderHUD(); resetIdle(); checkpoint();
    }

    // ---------- จบเกม ----------
    async function finish(result, how) {
      if (over) return;
      over = true; busy = false; clearTimeout(idleT); renderHUD();
      api.clearGame && api.clearGame();
      await wait(500);
      if (result === 'win') {
        say(rand(L.win)); Sound.play('win');
        api.modal(`
          <div class="end-card">
            <div class="end-title win">ชนะแล้ว! 🎉</div>
            <p>${how === 'hp' ? 'น็อก' + esc(C.myName) + 'ด้วยสกิล โหดมาก!' : 'รุกจน! เก่งที่สุดในโลกเลย'}</p>
            <p class="end-hearts">เก็บหัวใจได้ ${pHP} ดวง</p>
            <button class="btn" data-modal="ok">รับรางวัล 🎁</button>
          </div>`, () => { destroy(); api.onWin(pHP); });
      } else if (result === 'lose') {
        say(rand(L.lose)); Sound.play('lose');
        api.onLose();
        api.modal(`
          <div class="end-card">
            <div class="end-title lose">แพ้แล้ววว 🐷</div>
            <p>${how === 'hp' ? 'หัวใจหมดแล้ว' : 'โดนรุกจน'} ... ก็เธอเป็นปีศาจหมูไง~</p>
            <button class="btn" data-modal="ok">ลองใหม่ ⟳</button>
            <button class="btn ghost" data-modal="exit">กลับแผนที่</button>
          </div>`, a => { if (a === 'exit') { destroy(); api.onExit(); } else newGame(); });
      } else {
        say(rand(L.draw));
        api.modal(`
          <div class="end-card">
            <div class="end-title">เสมอ!</div><p>ไม่มีใครยอมใคร มาอีกตา!</p>
            <button class="btn" data-modal="ok">เล่นอีกตา ⟳</button>
          </div>`, () => newGame());
      }
    }

    // ---------- บันทึกตาที่เล่นค้าง ----------
    function checkpoint() {
      if (over || !alive || !api.saveGame || s.turn !== 'w') return;
      api.saveGame({ s, last, pHP, aiHP, pEn, aiEn, pShield, ply, capByP, capByAI });
    }
    function restore(g) {
      try {
        if (!g || !g.s || !Array.isArray(g.s.b) || g.s.b.length !== 64) return false;
        s = g.s; s.turn = 'w'; last = g.last || null; sel = -1; selMoves = []; busy = false; over = false;
        pHP = Math.min(pMax, g.pHP || pMax); aiHP = Math.min(aiMax, g.aiHP || aiMax);
        pEn = g.pEn || 0; aiEn = g.aiEn || 0; pShield = !!g.pShield; ply = g.ply || 0;
        capByP = g.capByP || []; capByAI = g.capByAI || [];
        render(); renderHUD(); say('กลับมาแล้วเหรอ~ เล่นต่อเลย! 💗'); resetIdle();
        return true;
      } catch (e) { return false; }
    }

    function newGame() {
      api.clearGame && api.clearGame();
      s = Chess.initial(); sel = -1; selMoves = []; last = null; busy = false; over = false;
      pHP = pMax; aiHP = aiMax; pEn = 0; aiEn = 0; pShield = false; ply = 0; capByP = []; capByAI = [];
      render(); renderHUD(); say(rand(L.start)); resetIdle();
    }
    function destroy() { alive = false; clearTimeout(idleT); clearInterval(typeT); }

    Sound.music('battle');
    if (!restore(api.resume)) newGame();
    // สำหรับทดสอบ
    window.__chessDebug = { get state() { return s; }, set aiHP(v) { aiHP = v; renderHUD(); }, finish, playerMove, get busy() { return busy; } };
    return { destroy };
  }
};
