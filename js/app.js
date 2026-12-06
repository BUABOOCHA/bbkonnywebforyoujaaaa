/* ===== ตัวหลักของเกม: หน้าจอ, ล็อกอิน, แผนที่ด่าน, รางวัล, อัลบั้ม ===== */
(() => {
  const C = window.GAME_CONFIG;
  const $ = (q, r = document) => r.querySelector(q);
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- hash รหัสผ่าน ----------
  function cyrb53(str, seed = 0) {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }
  window.hashCode = code => cyrb53('love-quest:' + code);

  // ---------- เก็บข้อมูล ----------
  const fill = t => String(t || '').replace(/\{me\}/g, C.myName).replace(/\{name\}/g, C.partnerName);
  const S = window.SaveStore;
  const Store = {
    name: () => S.get('lq_name'),
    setName: n => { S.set('lq_name', n); C.partnerName = n; },
    email: () => S.get('lq_email'),
    setEmail: e => S.set('lq_email', e),
    key: () => 'lq_prog_' + (Store.email() || 'guest'),
    get() { const p = S.getJSON(Store.key()) || {}; return Object.assign({ completed: {}, hearts: 0 }, p, { completed: Object.assign({}, p.completed) }); },
    save: p => S.setJSON(Store.key(), p),
    game: () => S.getJSON('lq_game'),
    clearGame: () => S.remove('lq_game')
  };
  // ---------- ส่งประวัติการเล่นไป Google Sheet ----------
  const SID = (() => { let v = SessionStore.get('lq_sid'); if (!v) { v = Math.random().toString(36).slice(2, 8); SessionStore.set('lq_sid', v); } return v; })();
  function deviceName() {
    const u = navigator.userAgent || '';
    const os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac OS X/.test(u) ? (navigator.maxTouchPoints > 1 ? 'iPad' : 'Mac') : /Linux/.test(u) ? 'Linux' : 'อื่นๆ';
    const app = /Line\//.test(u) ? 'LINE' : /Instagram/.test(u) ? 'Instagram' : /FBAN|FBAV/.test(u) ? 'Facebook' : /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'Browser';
    return os + ' · ' + app;
  }
  function log(event, data = {}) {
    let prog = { completed: {}, hearts: 0 };
    try { prog = Store.get(); } catch (e) {}
    const done = Object.keys(prog.completed || {}).map(Number).filter(n => !isNaN(n));
    const entry = Object.assign({
      event, name: Store.name() || '', email: Store.email() || '',
      coins: done.length, totalHearts: prog.hearts || 0, reached: done.length ? Math.max(...done) : 0,
      time: new Date().toISOString(), device: deviceName(), ua: navigator.userAgent, page: location.href.split('#')[0], session: SID
    }, data);
    try { const h = JSON.parse(localStorage.getItem('lq_log') || '[]'); h.push(entry); localStorage.setItem('lq_log', JSON.stringify(h.slice(-200))); } catch (e) {}
    if (!C.logEndpoint) return;
    // text/plain + no-cors = ไม่ติด CORS, ถ้าออฟไลน์หรือส่งไม่สำเร็จก็เงียบไป ไม่กวนเกม
    try { fetch(C.logEndpoint, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(entry) }).catch(() => {}); } catch (e) {}
  }

  // ---------- UI helpers ----------
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    window.scrollTo(0, 0);
  }
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }
  function modal(html, cb) {
    const m = $('#modal'); m.innerHTML = `<div class="modal-box pixel-box">${html}</div>`; m.classList.add('show');
    m.onclick = e => {
      const b = e.target.closest('[data-modal]');
      if (b) { Sound.play('click'); m.classList.remove('show'); m.onclick = null; cb && cb(b.dataset.modal); }
      else if (e.target === m && !m.querySelector('[data-modal="ok"]:only-of-type.must')) { /* แตะพื้นหลังไม่ปิด */ }
    };
  }
  const pixelHeart = Sprites.heart(false), coinImg = Sprites.coin();
  const coinCache = {};
  const coinFor = lv => { const r = lv.reward || {}, k = (r.coinPiece || 'K') + (r.coinTeam || 'blue'); return coinCache[k] || (coinCache[k] = Sprites.coin(r.coinPiece || 'K', r.coinTeam || 'blue')); };
  const fmtDate = iso => { try { return new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }); } catch (e) { return ''; } };

  // ---------- ภาพเมื่อยังไม่ได้ใส่รูป ----------
  function photoPlaceholder(text) {
    const c = document.createElement('canvas'); c.width = 240; c.height = 240; const x = c.getContext('2d');
    for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#ffd9e8' : '#ffe9f1'; x.fillRect(0, i * 20, 240, 20); }
    const pig = new Image(); pig.src = Sprites.piece('K', 'pink');
    x.fillStyle = '#5a2340'; x.font = 'bold 14px Mali, sans-serif'; x.textAlign = 'center';
    x.fillText(text || 'ใส่รูปของเราตรงนี้', 120, 205);
    x.fillText('💗', 120, 40);
    return new Promise(res => { pig.onload = () => { x.imageSmoothingEnabled = false; x.drawImage(pig, 72, 50, 96, 108); res(c.toDataURL()); }; });
  }
  function photoTag(src, alt) {
    return `<img class="photo" src="${esc(src || '')}" alt="${esc(alt || '')}" onerror="this.onerror=null;window.__ph(this)">`;
  }
  window.__ph = async img => { img.src = await photoPlaceholder('ใส่รูปที่ ' + (img.getAttribute('src') || 'assets/photos/')); };

  // ---------- หน้าเริ่มเกม ----------
  function buildTitle() {
    $('#scr-title').innerHTML = `
      <div class="logo">
        <div class="winged">
          <img class="wing l" src="${Sprites.wing()}" alt="">
          <img class="big-heart" src="${pixelHeart}" alt="">
          <img class="wing r" src="${Sprites.wing()}" alt="">
        </div>
        <h1 class="game-title">${esc(C.title)}</h1>
        <div class="ribbon">💗 ${esc(C.subtitle)} 💗</div>
      </div>
      <div class="mascots">
        <img class="bob" src="${Sprites.piece('K', 'pink')}" alt="">
        <span class="mini-heart">❤</span>
        <img class="bob d2" src="${Sprites.piece('K', 'blue')}" alt="">
      </div>
      <button class="btn big blink" id="btn-start">▶ แตะเพื่อเริ่ม</button>
      <div class="credit">made with 💗 by ${esc(C.myName)}</div>`;
    $('#btn-start').onclick = () => {
      Sound.init(); Sound.play('select'); Sound.music('map');
      log('open');
      let went = false;
      const go = () => {
        if (went) return; went = true;
        if (Store.name()) C.partnerName = Store.name();
        if (!Store.email() || !Store.name()) return goEmail();
        if (SessionStore.get('lq_ok') === '1') return goMap();
        goPass();
      };
      if (S.isReady()) return go();
      const b = $('#btn-start'); b.disabled = true; b.classList.remove('blink'); b.textContent = '💾 กำลังโหลดเซฟ...';
      S.onReady(go); setTimeout(go, 5000);
    };
  }

  // ---------- หน้าอีเมล ----------
  function goEmail() {
    $('#scr-email').innerHTML = `
      <div class="panel pixel-box">
        <img class="panel-pig bob" src="${Sprites.piece('K', 'blue')}" alt="">
        <h2>ใครมาเล่นน้าา? 💌</h2>
        <p>บอก${esc(C.myName)}หน่อยว่าเธอคือใคร</p>
        <form id="f-email" autocomplete="on">
          <label class="lbl" for="in-name">ตั้งชื่อตัวละครของเธอ 🐷</label>
          <input id="in-name" type="text" maxlength="14" placeholder="เช่น หมูน้อย" required value="${esc(Store.name() || '')}">
          <label class="lbl" for="in-email">อีเมลของเธอ</label>
          <input id="in-email" type="email" inputmode="email" placeholder="you@email.com" required autocomplete="email" value="${esc(Store.email() || '')}">
          <button class="btn" type="submit">ถัดไป ➜</button>
        </form>
        <p class="err" id="email-err"></p>
      </div>`;
    show('scr-email');
    $('#f-email').onsubmit = e => {
      e.preventDefault();
      const v = $('#in-email').value.trim().toLowerCase();
      const nm = $('#in-name').value.trim();
      if (!nm) { Sound.play('error'); $('#email-err').textContent = 'ตั้งชื่อก่อนน้าา'; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { Sound.play('error'); $('#email-err').textContent = 'อีเมลไม่ถูกต้องนะ'; return; }
      if (C.allowedEmails.length && !C.allowedEmails.map(x => x.toLowerCase()).includes(v)) {
        Sound.play('error'); $('#email-err').textContent = 'อีเมลนี้ไม่ได้รับเชิญนะ ปีศาจหมูไม่ให้เข้า 🐷'; log('blocked_email', { tried: v }); return;
      }
      Store.setEmail(v); Store.setName(nm); log('login', { name: nm }); Sound.play('select'); goPass();
    };
  }

  // ---------- หน้าใส่รหัส ----------
  function goPass() {
    let code = '', wrong = 0;
    const n = C.passcodeLength || 6;
    $('#scr-pass').innerHTML = `
      <div class="panel pixel-box">
        <img class="panel-pig bob" src="${Sprites.lock()}" alt="" style="width:56px">
        <h2>ใส่รหัสลับ 🔐</h2>
        <p class="small">สวัสดี <b>${esc(C.partnerName)}</b> (${esc(Store.email())}) <a href="#" id="not-me">(ไม่ใช่ฉัน)</a></p>
        <div class="code-boxes">${'<span></span>'.repeat(n)}</div>
        <div class="hint" id="hint" hidden>💡 ${esc(C.passcodeHint)}</div>
        <div class="keypad">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button data-k="${k}">${k}</button>`).join('')}
          <button data-k="hint" class="kp-hint">💡</button><button data-k="0">0</button><button data-k="del">⌫</button>
        </div>
      </div>`;
    show('scr-pass');
    const boxes = [...document.querySelectorAll('.code-boxes span')];
    const paint = () => boxes.forEach((b, i) => { b.textContent = code[i] ? '♥' : ''; b.classList.toggle('filled', !!code[i]); });
    const showHint = () => { $('#hint').hidden = false; Sound.play('page'); };
    const press = k => {
      if (k === 'hint') return showHint();
      if (k === 'del') { code = code.slice(0, -1); Sound.play('click'); return paint(); }
      if (code.length >= n) return;
      code += k; Sound.play('click'); paint();
      if (code.length === n) setTimeout(check, 180);
    };
    const check = () => {
      if (window.hashCode(code) === C.passcodeHash) {
        Sound.play('unlock'); SessionStore.set('lq_ok', '1'); log('passcode_ok');
        $('.code-boxes').classList.add('ok'); setTimeout(goMap, 600);
      } else {
        wrong++; Sound.play('error'); log('passcode_wrong');
        $('.code-boxes').classList.add('shake'); setTimeout(() => { $('.code-boxes').classList.remove('shake'); code = ''; paint(); }, 450);
        toast(['ผิดน้าา ลองใหม่', 'จำวันคบกันไม่ได้เหรอ! 😤', 'ก็เธอเป็นปีศาจหมู ลืมง่าย~'][Math.min(wrong - 1, 2)]);
        if (wrong >= 2) showHint();
      }
    };
    $('.keypad').onclick = e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); };
    document.onkeydown = e => {
      if (!$('#scr-pass').classList.contains('active')) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
    };
    $('#not-me').onclick = e => { e.preventDefault(); S.remove('lq_email'); S.remove('lq_name'); SessionStore.remove('lq_ok'); goEmail(); };
  }

  // ---------- แผนที่ด่าน ----------
  function levelState(lv, prog) {
    if (prog.completed[lv.id]) return 'done';
    if (lv.type === 'soon' || !window.LevelTypes[lv.type]) return 'soon';
    if (lv.opensOn && new Date() < new Date(lv.opensOn + 'T00:00:00')) return 'date';
    const idx = C.levels.indexOf(lv);
    if (idx > 0 && !prog.completed[C.levels[idx - 1].id]) return 'locked';
    return 'open';
  }

  function hud(prog) {
    const coins = Object.keys(prog.completed).length;
    return `
      <div class="hud pixel-box">
        <div class="hud-stat"><img src="${pixelHeart}" alt=""><span>× ${prog.hearts}</span></div>
        <button class="hud-stat hud-ach" data-go="album" title="Achievement"><img src="${coinImg}" alt=""><span>${coins}/${C.levels.length}</span></button>
        <div class="hud-btns">
          <button class="icon-btn" data-go="rename" title="เปลี่ยนชื่อ">✏️</button>
          <button class="icon-btn" data-go="album" title="อัลบั้ม">📖</button>
          <button class="icon-btn sound-toggle" title="เสียง">${Sound.isMuted() ? '🔇' : '🔊'}</button>
        </div>
      </div>`;
  }

  function goMap() {
    Sound.music('map');
    const prog = Store.get(), n = C.levels.length, GAP = 150, H = n * GAP + 140;
    const pos = C.levels.map((lv, i) => ({ x: 50 + 30 * Math.sin(i * 1.15 + 0.3), y: H - 110 - i * GAP }));
    const path = pos.map(p => `${p.x},${p.y}`).join(' ');
    const isl = {};
    $('#scr-map').innerHTML = `
      ${hud(prog)}
      <div class="map-title"><span>✦ เลือกด่าน ✦</span></div>
      <div class="map-scroll">
        <div class="map" style="height:${H}px">
          <svg class="map-path" viewBox="0 0 100 ${H}" preserveAspectRatio="none"><polyline points="${path}" /></svg>
          ${C.levels.map((lv, i) => {
            const st = levelState(lv, prog);
            const img = isl[st] || (isl[st] = Sprites.island(i + 3, st === 'open'));
            const badge = st === 'done' ? `<img class="isl-coin" src="${coinFor(lv)}" alt="">`
              : st === 'open' ? `<img class="isl-pig bob" src="${Sprites.piece('K', 'blue')}" alt="">`
              : st === 'soon' ? `<span class="isl-soon">☁️</span>` : `<img class="isl-lock" src="${Sprites.lock()}" alt="">`;
            return `
              <button class="island ${st}" data-lv="${i}" style="left:${pos[i].x}%;top:${pos[i].y}px">
                <img class="isl-img" src="${img}" alt="">
                <span class="isl-num">${lv.id}</span>
                ${badge}
                <span class="isl-label">${esc(lv.month)}<br><small>${esc(st === 'soon' ? 'เร็วๆ นี้' : lv.title)}</small></span>
              </button>`;
          }).join('')}
        </div>
      </div>`;
    show('scr-map');
    bindHud();
    // เลื่อนไปที่ด่านปัจจุบัน
    const cur = C.levels.findIndex(lv => levelState(lv, prog) === 'open');
    const sc = $('.map-scroll'), target = pos[cur >= 0 ? cur : 0].y;
    sc.scrollTop = Math.max(0, target - sc.clientHeight / 2);
    $('.map').onclick = e => {
      const b = e.target.closest('.island'); if (!b) return;
      const lv = C.levels[+b.dataset.lv], st = levelState(lv, prog);
      if (st === 'locked') { Sound.play('error'); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); return toast('ต้องผ่านด่านก่อนหน้าก่อนนะ 🔒'); }
      if (st === 'soon') { Sound.play('error'); return toast('ด่านนี้ยังไม่มา รอเดือนหน้านะ ☁️'); }
      if (st === 'date') { Sound.play('error'); return toast('ด่านนี้จะเปิดวันที่ ' + lv.opensOn + ' 💗'); }
      Sound.play('select');
      levelIntro(lv, st === 'done');
    };
  }

  function bindHud() {
    document.querySelectorAll('.sound-toggle').forEach(b => b.onclick = () => {
      Sound.init(); Sound.setMuted(!Sound.isMuted()); b.textContent = Sound.isMuted() ? '🔇' : '🔊'; Sound.play('click');
    });
    document.querySelectorAll('[data-go="album"]').forEach(b => b.onclick = () => { Sound.play('page'); goAlbum(); });
    document.querySelectorAll('[data-go="rename"]').forEach(b => b.onclick = () => {
      Sound.play('click');
      modal(`<h2>เปลี่ยนชื่อตัวละคร ✏️</h2>
        <input id="in-rename" type="text" maxlength="14" value="${esc(C.partnerName)}">
        <button class="btn" data-modal="ok">บันทึก</button><button class="btn ghost" data-modal="no">ยกเลิก</button>`, a => {
        const v = (document.getElementById('in-rename').value || '').trim();
        if (a === 'ok' && v) { Store.setName(v); log('rename', { name: v }); toast('สวัสดี ' + v + ' 💙'); }
      });
    });
    document.querySelectorAll('[data-go="map"]').forEach(b => b.onclick = () => { Sound.play('click'); goMap(); });
  }

  function levelIntro(lv, done) {
    const g = Store.game(), saved = g && g.level === lv.id && g.email === Store.email() ? g : null;
    const rules = lv.type === 'chess' ? `
      <ul class="rules">
        <li>เธอเป็น <b>ปีศาจหมูน้ำเงิน</b> เดินก่อน ✨</li>
        <li>กินหมากของ${esc(C.myName)} = ได้พลัง ⚡ (เบี้ย 1, ม้า/โคน 3, เรือ 5, ควีน 9)</li>
        <li>ใช้พลังกดสกิลโจมตี/ฮีล/โล่ ได้ระหว่างตาของเธอ</li>
        <li>ชนะได้ 2 ทาง: <b>รุกจน</b> หรือ <b>ทำให้หัวใจ${esc(C.myName)}หมด</b></li>
        <li>ระวัง! ${esc(C.myName)}ก็ใช้สกิลตีเธอได้นะ 😈</li>
      </ul>` : '';
    modal(`
      <div class="intro">
        <div class="intro-month">${esc(lv.month)}</div>
        <h2>${esc(lv.title)}</h2>
        ${done ? '<p class="done-tag">✓ ผ่านแล้ว — เล่นซ้ำได้นะ</p>' : ''}
        ${saved ? '<p class="done-tag">💾 มีตาที่เล่นค้างไว้ (' + esc(fmtDate(saved.at)) + ')</p>' : rules}
        ${saved ? '<button class="btn" data-modal="resume">เล่นต่อจากเดิม ▶</button>' : ''}
        <button class="btn${saved ? ' ghost' : ''}" data-modal="ok">${saved ? 'เริ่มใหม่ ⟳' : 'เริ่มเลย! ⚔️'}</button>
        ${done ? '<button class="btn ghost" data-modal="reward">ดูรางวัล 🎁</button>' : ''}
        <button class="btn ghost" data-modal="no">ไว้ก่อน</button>
      </div>`, a => { if (a === 'resume') startLevel(lv, saved); if (a === 'ok') { if (saved) Store.clearGame(); startLevel(lv); } if (a === 'reward') showReward(lv, Store.get().completed[lv.id].hearts, false); });
  }

  // ---------- เล่นด่าน ----------
  let current = null;
  function startLevel(lv, resume) {
    show('scr-level');
    log('level_start', { level: lv.id, resume: !!resume });
    current = window.LevelTypes[lv.type].start($('#scr-level'), {
      level: lv, cfg: C, modal,
      resume: resume ? resume.state : null,
      saveGame: state => S.setJSON('lq_game', { level: lv.id, email: Store.email(), at: new Date().toISOString(), state }),
      clearGame: () => Store.clearGame(),
      onWin: hearts => {
        const prog = Store.get(), first = !prog.completed[lv.id];
        if (first) prog.hearts += hearts;
        else if (hearts > prog.completed[lv.id].hearts) prog.hearts += hearts - prog.completed[lv.id].hearts;
        prog.completed[lv.id] = { hearts: Math.max(hearts, (prog.completed[lv.id] || {}).hearts || 0), at: new Date().toISOString() };
        Store.save(prog); Store.clearGame();
        log('level_win', { level: lv.id, hearts, first, coin: (lv.reward || {}).coinName || '' });
        showReward(lv, hearts, first);
      },
      onLose: () => log('level_lose', { level: lv.id }),
      onExit: () => goMap()
    });
  }

  // ---------- หน้ารางวัล ----------
  function showReward(lv, hearts, first) {
    Sound.music('reward');
    const r = lv.reward || {};
    $('#scr-reward').innerHTML = `
      <div class="reward">
        <div class="rays"></div>
        ${first ? '<div class="ach-banner">🏆 ปลดล็อก Achievement!</div>' : ''}
        <img class="coin-spin" src="${coinFor(lv)}" alt="">
        <h2 class="rw-title">${first ? 'ได้รับ' : ''} ${esc(r.coinName || 'เหรียญ')}! </h2>
        <div class="rw-sub">${esc(fill(r.coinDesc || ''))}</div>
        <div class="rw-sub">${esc(lv.month)} · ${esc(lv.title)} · <img src="${pixelHeart}" alt="" class="inline-heart"> ${hearts}</div>

        <div class="rw-item pixel-box" style="--d:.6s">
          <div class="rw-head">🔓 ปลดล็อก: ${esc(r.playlistTitle || 'เพลย์ลิสต์')}</div>
          ${r.playlistUrl ? `<a class="btn" href="${esc(r.playlistUrl)}" target="_blank" rel="noopener">🎧 เปิดเพลย์ลิสต์</a>` : ''}
        </div>

        <div class="rw-item pixel-box letter closed" style="--d:1.1s" id="letter">
          <div class="rw-head">💌 ${esc(fill(r.letterTitle || 'จดหมาย'))}</div>
          <div class="envelope">แตะเพื่อเปิดซองจดหมาย ✉️</div>
          <div class="letter-body">${esc(fill(r.letter)).replace(/\n/g, '<br>')}<div class="sign">— ${esc(C.myName)} 💗</div></div>
        </div>

        <div class="rw-item polaroid-wrap" style="--d:1.6s">
          <div class="polaroid">${photoTag(r.photo, r.caption)}<div class="cap">${esc(r.caption || '')}</div></div>
          <div class="saved">✓ เก็บการ์ดลงอัลบั้มแล้ว</div>
        </div>

        <div class="rw-btns" style="--d:2s">
          <button class="btn" data-go="map">🗺️ กลับแผนที่</button>
          <button class="btn ghost" data-go="album">📖 อัลบั้ม</button>
        </div>
      </div>`;
    show('scr-reward');
    bindHud();
    Sound.play('coin');
    setTimeout(() => Sound.play('unlock'), 700);
    $('#letter').onclick = e => { const l = e.currentTarget; if (l.classList.contains('closed')) { l.classList.remove('closed'); Sound.play('page'); } };
  }

  // ---------- อัลบั้ม ----------
  function goAlbum() {
    const prog = Store.get();
    $('#scr-album').innerHTML = `
      ${hud(prog)}
      <div class="map-title"><span>🏆 Achievement ${Object.keys(prog.completed).length}/${C.levels.length}</span></div>
      <div class="ach-shelf pixel-box">
        ${C.levels.map((lv, i) => {
          const done = prog.completed[lv.id], r = lv.reward || {};
          return `<button class="ach ${done ? 'got' : 'no'}" data-i="${i}" ${done ? '' : 'disabled'}>
            <img src="${coinFor(lv)}" alt="">
            <span class="ach-name">${done ? esc(r.coinName || 'เหรียญ') : '???'}</span>
            <span class="ach-month">${esc(lv.month)}</span>
          </button>`;
        }).join('')}
      </div>
      <div class="map-title"><span>📖 การ์ดความทรงจำ</span></div>
      <div class="album">
        ${C.levels.map((lv, i) => {
          const done = prog.completed[lv.id], r = lv.reward || {};
          return done ? `
            <button class="card done" data-i="${i}">
              <div class="polaroid">${photoTag(r.photo, r.caption)}<div class="cap">${esc(lv.month)}</div></div>
              <img class="card-coin" src="${coinFor(lv)}" alt="">
            </button>` : `
            <div class="card locked"><div class="polaroid"><div class="photo q">?</div><div class="cap">${esc(lv.month)}</div></div></div>`;
        }).join('')}
      </div>
      <div class="center"><button class="btn" data-go="map">🗺️ กลับแผนที่</button></div>`;
    show('scr-album');
    bindHud();
    $('.ach-shelf').onclick = e => {
      const a = e.target.closest('.ach.got'); if (!a) return;
      const lv = C.levels[+a.dataset.i], r = lv.reward || {}, d = prog.completed[lv.id];
      Sound.play('coin');
      modal(`<div class="ach-detail">
          <div class="intro-month">🏆 Achievement · ${esc(lv.month)}</div>
          <img class="coin-spin" src="${coinFor(lv)}" alt="">
          <h2>${esc(r.coinName || 'เหรียญ')}</h2>
          <p>${esc(fill(r.coinDesc || lv.title))}</p>
          <p class="small">ได้รับเมื่อ ${esc(fmtDate(d.at))} · <img src="${pixelHeart}" alt="" class="inline-heart"> ${d.hearts}</p>
          <button class="btn" data-modal="reward">ดูรางวัล 🎁</button><button class="btn ghost" data-modal="no">ปิด</button>
        </div>`, x => { if (x === 'reward') showReward(lv, d.hearts, false); });
    };
    $('.album').onclick = e => {
      const c = e.target.closest('.card.done'); if (!c) return;
      const lv = C.levels[+c.dataset.i];
      Sound.play('page');
      showReward(lv, prog.completed[lv.id].hearts, false);
    };
  }

  // ---------- เริ่ม ----------
  if (Store.name()) C.partnerName = Store.name();
  document.addEventListener('pointerdown', () => Sound.init(), { once: true });
  buildTitle();
  show('scr-title');
  // เมื่อโหลดเซฟจากบัญชีเสร็จ อัปเดตชื่อและหน้าที่เปิดอยู่
  S.onReady(changed => {
    if (!changed) return;
    if (Store.name()) C.partnerName = Store.name();
    Sound.setMuted(S.get('lq_muted') === '1', true);
    const act = document.querySelector('.screen.active');
    if (act && act.id === 'scr-map') goMap();
    else if (act && act.id === 'scr-album') goAlbum();
  });
  window.__app = { goMap, goAlbum, showReward, startLevel, Store };
})();
