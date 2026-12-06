/* ===== Chess engine (เดินถูกกติกา + AI ระดับกลาง) =====
   board: array 64 ช่อง, index 0 = a8 (มุมซ้ายบน), 63 = h1
   ตัวพิมพ์ใหญ่ = ฝ่ายผู้เล่น (ขาว/หมูน้ำเงิน), ตัวพิมพ์เล็ก = AI (ดำ/หมูชมพู) */
(function (root) {
  const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
  const PST = {
    P: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5,
        0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    N: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
        -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    B: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
        -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    R: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
        -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    Q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
        0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    K: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
        -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
  };
  const N_OFF = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  const K_OFF = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  const B_DIR = [[-1,-1],[-1,1],[1,-1],[1,1]];
  const R_DIR = [[-1,0],[1,0],[0,-1],[0,1]];

  const colorOf = p => (p ? (p === p.toUpperCase() ? 'w' : 'b') : null);
  const other = c => (c === 'w' ? 'b' : 'w');

  function initial() {
    const s = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
    return { b: s.split('').map(c => (c === '.' ? null : c)), turn: 'w',
             castle: { K: true, Q: true, k: true, q: true }, ep: -1 };
  }

  function attacked(b, sq, by) {
    const r = sq >> 3, c = sq & 7, W = by === 'w';
    const pr = W ? r + 1 : r - 1, pawn = W ? 'P' : 'p';
    if (pr >= 0 && pr < 8) {
      if (c > 0 && b[pr * 8 + c - 1] === pawn) return true;
      if (c < 7 && b[pr * 8 + c + 1] === pawn) return true;
    }
    const kn = W ? 'N' : 'n', kg = W ? 'K' : 'k';
    for (const [dr, dc] of N_OFF) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === kn) return true; }
    for (const [dr, dc] of K_OFF) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === kg) return true; }
    const bq1 = W ? 'B' : 'b', rq1 = W ? 'R' : 'r', q = W ? 'Q' : 'q';
    for (const [dr, dc] of B_DIR) {
      let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const p = b[rr * 8 + cc]; if (p) { if (p === bq1 || p === q) return true; break; } rr += dr; cc += dc; }
    }
    for (const [dr, dc] of R_DIR) {
      let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const p = b[rr * 8 + cc]; if (p) { if (p === rq1 || p === q) return true; break; } rr += dr; cc += dc; }
    }
    return false;
  }

  function pseudo(s) {
    const b = s.b, me = s.turn, moves = [];
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (!p || colorOf(p) !== me) continue;
      const r = sq >> 3, c = sq & 7, t = p.toUpperCase();
      const add = (to, extra) => moves.push(Object.assign({ from: sq, to, piece: p, cap: b[to] }, extra));
      if (t === 'P') {
        const dir = me === 'w' ? -1 : 1, start = me === 'w' ? 6 : 1, last = me === 'w' ? 0 : 7;
        const addP = to => ((to >> 3) === last ? add(to, { promo: me === 'w' ? 'Q' : 'q' }) : add(to));
        const r1 = r + dir;
        if (r1 >= 0 && r1 < 8 && !b[r1 * 8 + c]) {
          addP(r1 * 8 + c);
          if (r === start && !b[(r + 2 * dir) * 8 + c]) add((r + 2 * dir) * 8 + c, { dbl: true });
        }
        for (const dc of [-1, 1]) {
          const cc = c + dc;
          if (cc < 0 || cc > 7 || r1 < 0 || r1 > 7) continue;
          const to = r1 * 8 + cc;
          if (b[to] && colorOf(b[to]) !== me) addP(to);
          else if (to === s.ep) add(to, { ep: true, cap: me === 'w' ? 'p' : 'P' });
        }
      } else if (t === 'N' || t === 'K') {
        for (const [dr, dc] of t === 'N' ? N_OFF : K_OFF) {
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
          const to = rr * 8 + cc;
          if (!b[to] || colorOf(b[to]) !== me) add(to);
        }
        if (t === 'K') {
          const opp = other(me);
          if (me === 'w' && sq === 60 && !attacked(b, 60, opp)) {
            if (s.castle.K && !b[61] && !b[62] && b[63] === 'R' && !attacked(b, 61, opp) && !attacked(b, 62, opp)) add(62, { castle: 'K' });
            if (s.castle.Q && !b[59] && !b[58] && !b[57] && b[56] === 'R' && !attacked(b, 59, opp) && !attacked(b, 58, opp)) add(58, { castle: 'Q' });
          }
          if (me === 'b' && sq === 4 && !attacked(b, 4, opp)) {
            if (s.castle.k && !b[5] && !b[6] && b[7] === 'r' && !attacked(b, 5, opp) && !attacked(b, 6, opp)) add(6, { castle: 'k' });
            if (s.castle.q && !b[3] && !b[2] && !b[1] && b[0] === 'r' && !attacked(b, 3, opp) && !attacked(b, 2, opp)) add(2, { castle: 'q' });
          }
        }
      } else {
        const dirs = t === 'B' ? B_DIR : t === 'R' ? R_DIR : B_DIR.concat(R_DIR);
        for (const [dr, dc] of dirs) {
          let rr = r + dr, cc = c + dc;
          while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
            const to = rr * 8 + cc;
            if (b[to]) { if (colorOf(b[to]) !== me) add(to); break; }
            add(to); rr += dr; cc += dc;
          }
        }
      }
    }
    return moves;
  }

  function make(s, m) {
    const b = s.b.slice();
    b[m.to] = m.promo || m.piece;
    b[m.from] = null;
    if (m.ep) b[m.to + (s.turn === 'w' ? 8 : -8)] = null;
    if (m.castle === 'K') { b[61] = 'R'; b[63] = null; }
    if (m.castle === 'Q') { b[59] = 'R'; b[56] = null; }
    if (m.castle === 'k') { b[5] = 'r'; b[7] = null; }
    if (m.castle === 'q') { b[3] = 'r'; b[0] = null; }
    const castle = Object.assign({}, s.castle);
    if (m.piece === 'K') castle.K = castle.Q = false;
    if (m.piece === 'k') castle.k = castle.q = false;
    if (m.from === 63 || m.to === 63) castle.K = false;
    if (m.from === 56 || m.to === 56) castle.Q = false;
    if (m.from === 7 || m.to === 7) castle.k = false;
    if (m.from === 0 || m.to === 0) castle.q = false;
    return { b, turn: other(s.turn), castle, ep: m.dbl ? (m.from + m.to) / 2 : -1 };
  }

  const kingSq = (b, color) => b.indexOf(color === 'w' ? 'K' : 'k');
  function legal(s) {
    return pseudo(s).filter(m => { const n = make(s, m); return !attacked(n.b, kingSq(n.b, s.turn), n.turn); });
  }
  function inCheck(s) { return attacked(s.b, kingSq(s.b, s.turn), other(s.turn)); }
  function insufficient(b) {
    const rest = b.filter(p => p && p.toUpperCase() !== 'K');
    if (rest.length === 0) return true;
    return rest.length === 1 && (rest[0].toUpperCase() === 'N' || rest[0].toUpperCase() === 'B');
  }
  function status(s) {
    if (legal(s).length === 0) return inCheck(s) ? 'mate' : 'stalemate';
    if (insufficient(s.b)) return 'draw';
    return 'play';
  }

  // ===== AI =====
  function evaluate(b) { // มุมมองฝ่ายขาว
    let sc = 0;
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (!p) continue;
      const t = p.toUpperCase();
      if (p === t) sc += VAL[t] + PST[t][i];
      else sc -= VAL[t] + PST[t][i ^ 56];
    }
    return sc;
  }
  const material = b => b.reduce((a, p) => a + (p ? (p === p.toUpperCase() ? 1 : -1) * VAL[p.toUpperCase()] : 0), 0);
  const order = ms => ms.sort((a, z) => (z.cap ? 10 * VAL[z.cap.toUpperCase()] - VAL[z.piece.toUpperCase()] + 1e4 : 0) - (a.cap ? 10 * VAL[a.cap.toUpperCase()] - VAL[a.piece.toUpperCase()] + 1e4 : 0));

  function quiesce(s, alpha, beta, qd) {
    const stand = (s.turn === 'w' ? 1 : -1) * evaluate(s.b);
    if (qd === 0 || stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    for (const m of order(legal(s).filter(m => m.cap))) {
      const v = -quiesce(make(s, m), -beta, -alpha, qd - 1);
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  function negamax(s, depth, alpha, beta) {
    const ms = legal(s);
    if (ms.length === 0) return inCheck(s) ? -100000 - depth : 0;
    if (depth === 0) return quiesce(s, alpha, beta, 3);
    let best = -Infinity;
    for (const m of order(ms)) {
      const v = -negamax(make(s, m), depth - 1, -beta, -alpha);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }
  /* opts.blunder = โอกาส (0-1) ที่ AI จะเลือกตาที่ไม่ดีที่สุด, opts.noise = ความมั่วของคะแนน */
  function bestMove(s, opts = {}) {
    const depth = opts.depth == null ? 2 : opts.depth, noise = opts.noise || 0, blunder = opts.blunder || 0;
    const ms = order(legal(s));
    if (!ms.length) return null;
    const scored = ms.map(m => ({ m, v: -negamax(make(s, m), depth, -Infinity, Infinity) + (Math.random() * 2 - 1) * noise }));
    scored.sort((a, z) => z.v - a.v);
    let pick = scored[0];
    // ใจดี: ถ้าเจอตารุกจน บางครั้งจะ "มองไม่เห็น"
    if (pick.v > 50000 && opts.mercy && Math.random() < opts.mercy && scored.length > 1 && scored[1].v > -50000) pick = scored[1];
    if (Math.random() < blunder && scored.length > 1) {
      const pool = opts.wild ? scored.slice(1) : scored.slice(1, Math.min(6, scored.length));
      pick = pool[Math.floor(Math.random() * pool.length)];
      pick.blunder = true;
    }
    return Object.assign({}, pick.m, { blunder: !!pick.blunder });
  }

  const api = { initial, legal, make, status, inCheck, bestMove, material, colorOf, VAL, attacked, pseudo };
  if (typeof module !== 'undefined') module.exports = api; else root.Chess = api;
})(this);
