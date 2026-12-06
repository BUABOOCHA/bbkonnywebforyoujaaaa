/* ===== ระบบบันทึกเกม =====
   เก็บ 3 ชั้น: หน่วยความจำ -> localStorage (ถ้าใช้ได้) -> บัญชี Claude ของคนเล่น (db: data/users/<id>/state)
   ชั้นบัญชีทำให้ความคืบหน้าไม่หายแม้รีโหลด, เปิดเวอร์ชันใหม่ หรือเปลี่ยนเครื่อง */
window.SaveStore = (() => {
  const LS_KEY = 'lq_save_v2';
  const mem = { kv: {}, updatedAt: 0 };
  const readyCbs = [];
  let ls = null, remoteDoc = null, writing = false, dirty = false, timer = null, ready = false;

  // ---------- localStorage แบบปลอดภัย ----------
  try { const t = '__lq_t'; localStorage.setItem(t, '1'); localStorage.removeItem(t); ls = localStorage; } catch (e) { ls = null; }
  const lsGet = k => { try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } };
  const lsSet = (k, v) => { try { ls && ls.setItem(k, v); } catch (e) {} };

  // โหลดจากเครื่อง (รวมข้อมูลรุ่นเก่าที่เก็บเป็นคีย์แยกๆ)
  try { const j = JSON.parse(lsGet(LS_KEY)); if (j && j.kv) Object.assign(mem, j); } catch (e) {}
  if (ls) {
    try {
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (/^lq_(name|email|muted|prog_.+)$/.test(k) && !(k in mem.kv)) mem.kv[k] = ls.getItem(k);
      }
    } catch (e) {}
  }

  // ---------- รวมข้อมูลสองฝั่ง ----------
  const parse = v => { try { return JSON.parse(v); } catch (e) { return null; } };
  function mergeProg(a, b) {
    const pa = parse(a) || {}, pb = parse(b) || {};
    const completed = Object.assign({}, pa.completed);
    for (const [id, c] of Object.entries(pb.completed || {})) {
      const o = completed[id];
      if (!o || (c.hearts || 0) > (o.hearts || 0)) completed[id] = c;
    }
    const hearts = Object.values(completed).reduce((s, c) => s + (c.hearts || 0), 0);
    return JSON.stringify(Object.assign({}, pa, pb, { completed, hearts: Math.max(hearts, pa.hearts || 0, pb.hearts || 0) }));
  }
  function merge(local, remote) {
    const newer = (remote.updatedAt || 0) > (local.updatedAt || 0) ? remote : local;
    const older = newer === remote ? local : remote;
    const kv = Object.assign({}, older.kv, newer.kv);
    for (const k of Object.keys(kv)) {
      if (k.startsWith('lq_prog_') && local.kv[k] != null && remote.kv[k] != null) kv[k] = mergeProg(local.kv[k], remote.kv[k]);
    }
    // ตาที่ค้างอยู่ใช้ของฝั่งที่ใหม่กว่า (รวมถึงกรณีฝั่งใหม่ลบทิ้งไปแล้ว)
    if (newer.kv.lq_game == null) delete kv.lq_game;
    return { kv, updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0) };
  }

  // ---------- เขียนลงบัญชี ทีละครั้ง ----------
  function persistLocal() { lsSet(LS_KEY, JSON.stringify(mem)); }
  function schedule() {
    persistLocal();
    dirty = true; clearTimeout(timer); timer = setTimeout(flush, 500);
  }
  async function flush() {
    if (!remoteDoc || writing || !dirty) return;
    writing = true; dirty = false;
    try { await remoteDoc.set({ kv: mem.kv, updatedAt: mem.updatedAt }); }
    catch (e) { dirty = true; console.warn('[save] remote write failed', e); }
    writing = false;
    if (dirty) timer = setTimeout(flush, 1500);
  }
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  function markReady(changed) {
    if (ready) return; ready = true;
    readyCbs.splice(0).forEach(cb => { try { cb(changed); } catch (e) { console.error(e); } });
  }

  async function connect() {
    const giveUp = setTimeout(() => markReady(false), 10000);
    try {
      if (!window.claude || !window.claude.use) return markReady(false);
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return markReady(false);
      const id = await user.id();
      if (!id) return markReady(false);
      remoteDoc = db.collection('data/users/' + id).doc('state');
      const snap = await remoteDoc.get();
      const data = snap && (typeof snap.data === 'function' ? snap.data() : snap);
      const remote = data && data.kv ? data : null;
      let changed = false;
      if (remote) {
        const before = JSON.stringify(mem.kv);
        Object.assign(mem, merge(mem, remote));
        changed = before !== JSON.stringify(mem.kv);
        persistLocal();
        if (JSON.stringify(remote.kv) !== JSON.stringify(mem.kv)) { dirty = true; flush(); }
      } else if (Object.keys(mem.kv).length) { dirty = true; flush(); }
      clearTimeout(giveUp);
      markReady(changed);
    } catch (e) {
      console.warn('[save] remote unavailable', e);
      clearTimeout(giveUp); markReady(false);
    }
  }
  connect();

  return {
    get: k => (k in mem.kv ? mem.kv[k] : null),
    set(k, v) { v = String(v); if (mem.kv[k] === v) return; mem.kv[k] = v; mem.updatedAt = Date.now(); schedule(); },
    remove(k) { if (!(k in mem.kv)) return; delete mem.kv[k]; mem.updatedAt = Date.now(); schedule(); },
    getJSON: k => parse(k in mem.kv ? mem.kv[k] : null),
    setJSON(k, v) { this.set(k, JSON.stringify(v)); },
    onReady(cb) { if (ready) cb(false); else readyCbs.push(cb); },
    isCloud: () => !!remoteDoc,
    isReady: () => ready,
    flush
  };
})();

// ความจำระยะสั้นต่อแท็บ (แทน sessionStorage ที่อาจใช้ไม่ได้ในบางที่)
window.SessionStore = (() => {
  const m = {};
  let ss = null; try { sessionStorage.setItem('__t', '1'); sessionStorage.removeItem('__t'); ss = sessionStorage; } catch (e) {}
  return {
    get: k => { try { return ss ? ss.getItem(k) : (m[k] ?? null); } catch (e) { return m[k] ?? null; } },
    set: (k, v) => { m[k] = v; try { ss && ss.setItem(k, v); } catch (e) {} },
    remove: k => { delete m[k]; try { ss && ss.removeItem(k); } catch (e) {} }
  };
})();
