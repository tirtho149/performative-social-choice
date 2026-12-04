/* Performative social choice project page: interactive pieces built from the paper's
   definitions. Electorates are toy distributions; the report calculator defaults to the
   paper's hypothetical example. The paper reports no experiment. */
(function () {
  'use strict';
  var U = window.UI, $ = U.$, s = U.s, h = U.h;
  function f2(x) { return (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2); }
  function f3(x) { return (x < 0 ? '−' : '') + Math.abs(x).toFixed(3); }
  function sgn(x) { return x > 1e-9 ? 1 : (x < -1e-9 ? -1 : 0); }
  function pill(cls, t) { return '<span class="v ' + cls + '">' + t + '</span>'; }

  /* margin after moving mass e (total variation) between a>b and b>a rankings, as in the proof of Proposition 3 */
  function shift(m, e) { return e >= 0 ? m + 2 * Math.min(e, (1 - m) / 2) : m - 2 * Math.min(-e, (1 + m) / 2); }
  function cell(ma, mb) {
    var x = sgn(ma), y = sgn(mb);
    if (!x || !y) return ['tie', 'n', 'a tie: depends on tie-breaking'];
    if (x > 0 && y > 0) return ['a robust', 'rob', '<b>a robust</b>: a wins in both regimes'];
    if (x < 0 && y < 0) return ['b robust', 'rob', '<b>b robust</b>: b wins in both regimes'];
    if (x > 0) return ['lock-in', 'lock', '<b>Lock-in</b>: each incumbent wins its own re-vote'];
    return ['reversal', 'rev', '<b>Reversal</b>: each electorate prefers the other model'];
  }

  /* ---------- hero: regime simulator ---------- */
  var st = { inc: 'a' };
  var sRef = $('s-ref'), sEa = $('s-ea'), sEb = $('s-eb');
  var PRESETS = { 'Robust': [0.2, 0.05, 0.05], 'Lock-in': [0.04, 0.06, 0.06], 'Reversal': [0, -0.05, -0.05], 'Outside the band': [0.25, 0.08, 0.08] };
  Object.keys(PRESETS).forEach(function (k) {
    var b = h('button', { type: 'button', class: 'button is-small is-rounded' }, k);
    b.addEventListener('click', function () { var p = PRESETS[k]; sRef.value = p[0]; sEa.value = p[1]; sEb.value = p[2]; sim(); });
    $('presets').appendChild(b);
  });
  U.seg($('inc-seg'), ['a', 'b'], 'a', function (o) { st.inc = o; sim(); }, 'Incumbent model');

  function strip(title, m, m0, obs) {
    var n = Math.round(50 * (1 + m)), n0 = Math.round(50 * (1 + m0)), dots = '';
    for (var i = 0; i < 100; i++) {
      var mv = (n > n0 && i >= n0 && i < n) || (n < n0 && i >= n && i < n0);
      dots += '<i class="' + (i < n ? 'A' : 'B') + (mv ? ' mv' : '') + '"></i>';
    }
    return '<div class="strip' + (obs ? ' obs' : '') + '"><div class="st"><span>' + title + (obs ? ' &middot; <b>observed in logs</b>' : '') + '</span><span class="mono">m = ' + f2(m) + '</span></div><div class="dots" aria-hidden="true">' + dots + '</div></div>';
  }

  var R = 0.7, W = 300, P = 34;
  function X(v) { return P + (v + R) / (2 * R) * (W - 2 * P); }
  function Y(v) { return W - P - (v + R) / (2 * R) * (W - 2 * P); }
  function plane(m0, ma, mb, eps, cl) {
    var host = $('plane'); host.innerHTML = '';
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + W, role: 'img', 'aria-label': 'Sign plane: margin in a’s electorate against margin in b’s electorate' });
    svg.appendChild(s('line', { x1: X(-R), x2: X(R), y1: Y(0), y2: Y(0), class: 'ax' }));
    svg.appendChild(s('line', { x1: X(0), x2: X(0), y1: Y(-R), y2: Y(R), class: 'ax' }));
    svg.appendChild(s('line', { x1: X(-R), y1: Y(-R), x2: X(R), y2: Y(R), class: 'diag' }));
    [['a robust', .38, .55], ['b robust', -.38, -.55], ['lock-in', .38, -.55], ['reversal', -.38, .55]].forEach(function (q) {
      svg.appendChild(s('text', { x: X(q[1]), y: Y(q[2]), 'text-anchor': 'middle', class: 'q' + (cl[0] === q[0] ? ' on' : '') }, q[0]));
    });
    var hw = 2 * eps, inOne = Math.abs(m0) > hw;
    var col = inOne ? '#0072B2' : '#D55E00';
    function c(v) { return Math.max(-R, Math.min(R, v)); }
    svg.appendChild(s('rect', { x: X(c(m0 - hw)), y: Y(c(m0 + hw)), width: X(c(m0 + hw)) - X(c(m0 - hw)), height: Y(c(m0 - hw)) - Y(c(m0 + hw)), class: 'box', stroke: col }));
    svg.appendChild(s('circle', { cx: X(m0), cy: Y(m0), r: 3.5, fill: col }));
    svg.appendChild(s('line', { x1: X(c(ma)) - 6, y1: Y(c(mb)) - 6, x2: X(c(ma)) + 6, y2: Y(c(mb)) + 6, stroke: '#0b2545', 'stroke-width': 2.6 }));
    svg.appendChild(s('line', { x1: X(c(ma)) - 6, y1: Y(c(mb)) + 6, x2: X(c(ma)) + 6, y2: Y(c(mb)) - 6, stroke: '#0b2545', 'stroke-width': 2.6 }));
    svg.appendChild(s('text', { x: W / 2, y: W - 8, 'text-anchor': 'middle', class: 'lab' }, 'm_a(a,b): electorate shaped by a'));
    svg.appendChild(s('text', { x: 12, y: W / 2, 'text-anchor': 'middle', class: 'lab', transform: 'rotate(-90 12 ' + W / 2 + ')' }, 'm_b(a,b): electorate shaped by b'));
    host.appendChild(svg);
    return inOne;
  }

  function winner(m) { return m > 0 ? 'a' : (m < 0 ? 'b' : null); }
  function sim() {
    var m0 = +sRef.value, ea = +sEa.value, eb = +sEb.value;
    $('o-ref').textContent = f2(m0); $('o-ea').textContent = f2(ea); $('o-eb').textContent = f2(eb);
    var ma = shift(m0, ea), mb = shift(m0, -eb), eps = Math.max(Math.abs(ea), Math.abs(eb));
    var row = { a: ma, b: mb };
    $('strips').innerHTML = strip('Reference &empty; (holdout)', m0, m0, false) + strip('Regime <span class="ca">a</span>', ma, m0, st.inc === 'a') + strip('Regime <span class="cb">b</span> (rival arm)', mb, m0, st.inc === 'b');
    var cl = cell(ma, mb), inOne = plane(m0, ma, mb, eps, cl);
    var lw = winner(row[st.inc]);
    $('v-log').innerHTML = lw ? pill(lw, '“users chose ' + lw + '”') : pill('n', 'tie');
    var hw = winner(m0);
    $('v-hold').innerHTML = hw ? pill(hw, hw + ' wins') : pill('n', 'tie');
    $('v-rival').innerHTML = (mb > 0 ? pill('a', 'a certified') : pill('n', 'a not certified')) + ' ' + (ma < 0 ? pill('b', 'b certified') : pill('n', 'b not certified'));
    var cur = st.inc, ch = '';
    for (var t = 0; t < 7; t++) { ch += '<span class="c ' + cur.toUpperCase() + '">' + cur + '</span>'; var w = winner(row[cur]); if (w) cur = w; }
    $('v-retrain').innerHTML = ch;
    var band = Math.abs(m0) > 2 * eps ? 'Outside the contested band: the box stays in one quadrant.' : (Math.abs(m0) < 2 * eps ? 'Inside the contested band, |m∅| < 2ε: deployment can decide the vote.' : 'On the edge of the band: depends on tie-breaking.');
    $('v-note').innerHTML = cl[2] + '. ' + band + ' Rival ratification of <span class="ca">a</span> reads only row <span class="cb">b</span>, so <span class="ca">a</span>’s own pull cannot earn it.';
  }
  [sRef, sEa, sEb].forEach(function (el) { el.addEventListener('input', sim); });
  sim();

  /* ---------- Proposition 1: self-ratification ---------- */
  var ALT = ['a', 'b', 'c'];
  var RANKS = ['abc', 'acb', 'bac', 'bca', 'cab', 'cba'];
  var REF = [0.22, 0.14, 0.18, 0.12, 0.20, 0.14];
  var GMAP = { 'Identity': { a: 'a', b: 'b', c: 'c' }, 'Cycle a→b→c→a': { a: 'b', b: 'c', c: 'a' }, 'Constant a': { a: 'a', b: 'a', c: 'a' } };
  var sr = { g: 'Identity', f: 'Plurality' };
  function score(mu, rule) {
    var sc = { a: 0, b: 0, c: 0 };
    RANKS.forEach(function (r, i) { if (rule === 'Plurality') sc[r[0]] += mu[i]; else { sc[r[0]] += 2 * mu[i]; sc[r[1]] += mu[i]; } });
    return sc;
  }
  function rule(mu, rf) { var sc = score(mu, rf), best = 'a'; ALT.forEach(function (x) { if (sc[x] > sc[best] + 1e-12) best = x; }); return best; }
  function firsts(mu) { var o = { a: 0, b: 0, c: 0 }; RANKS.forEach(function (r, i) { o[r[0]] += mu[i]; }); return o; }
  function target(t) { var rest = ALT.filter(function (x) { return x !== t; }); return RANKS.indexOf(t + rest.join('')); }
  function bar(mu) {
    var fc = firsts(mu);
    return '<div class="bar3">' + ALT.map(function (x) { var p = Math.round(fc[x] * 100); return '<span class="' + x.toUpperCase() + '" style="flex-basis:' + p + '%">' + (p >= 9 ? x + ' ' + p + '%' : '') + '</span>'; }).join('') + '</div>';
  }
  function srDraw() {
    var g = GMAP[sr.g], html = '', nSelf = 0;
    html += '<div class="srr"><div class="rn">Reference &empty;<small>toy electorate</small></div>' + bar(REF) + '<div class="res">winner <b>' + rule(REF, sr.f) + '</b></div></div>';
    ALT.forEach(function (z) {
      var t = g[z], k = target(t), lam = 0, mu = REF;
      for (var j = 0; j <= 100; j++) {
        lam = j / 100;
        mu = REF.map(function (p, i) { return (1 - lam) * p + (i === k ? lam : 0); });
        if (rule(mu, sr.f) === t) break;
      }
      var self = t === z; if (self) nSelf++;
      var d = lam * (1 - REF[k]);
      html += '<div class="srr' + (self ? ' self' : '') + '"><div class="rn">Regime ' + z + '<small>&mu;<sub>' + z + '</sub>, d to &empty; = ' + d.toFixed(3) + '</small></div>' + bar(mu) + '<div class="res">f(&mu;<sub>' + z + '</sub>) = <b>' + t + '</b><br>' + (self ? pill('rob', 'self-ratified') : pill('n', 'not self-ratified')) + '</div></div>';
    });
    $('sr-rows').innerHTML = html;
    $('sr-sum').textContent = nSelf + ' of 3 alternatives self-ratified.';
  }
  U.seg($('sr-g'), Object.keys(GMAP), sr.g, function (o) { sr.g = o; srDraw(); }, 'Map g');
  U.seg($('sr-f'), ['Plurality', 'Borda'], sr.f, function (o) { sr.f = o; srDraw(); }, 'Rule f');
  srDraw();

  /* ---------- Proposition 2: the chain from mu to nu ---------- */
  var EPS = [0.2, 0.1, 0.05, 0.02, 0.01, 0.005], MU = 0.3, NU = -0.3;
  function chain() {
    var eps = EPS[+$('s-k').value], K = Math.ceil(1 / eps), html = '', flip = -1, prev = null;
    $('o-k').textContent = eps;
    for (var k = 0; k <= K; k++) {
      var m = MU * (1 - k / K) + NU * (k / K), w = m >= 0 ? 'A' : 'B';
      if (prev && w !== prev && flip < 0) flip = k;
      prev = w;
      html += '<span class="c ' + w + (k === flip ? ' flip' : '') + '" title="step ' + k + ': margin ' + f2(m) + '"></span>';
    }
    var row = $('chain'); row.innerHTML = html; row.style.gap = K > 60 ? '0' : '3px';
    $('chain-note').innerHTML = 'Majority on {a, b} along ' + (K + 1) + ' electorates, consecutive ones within distance &epsilon;. The winner changes at step ' + flip + ' (ringed): two electorates within &epsilon; get different winners. A smaller &epsilon; only adds steps.';
  }
  $('s-k').addEventListener('input', chain); chain();

  /* ---------- regime array and characterization ---------- */
  var ROWS = ['∅', 'a', 'b', 'c'], COLS = ['a,b', 'a,c', 'b,c'];
  var READS = { S: [[1, 0], [1, 1]], R: [[2, 0], [3, 1]], H: [[0, 0], [0, 1]] };
  var NAMES = { 'Self-ratification': 'S', 'Rival ratification': 'R', 'Holdout': 'H' };
  function grid(test) {
    var html = '<div></div>' + COLS.map(function (c) { return '<div class="h">' + c + '</div>'; }).join('');
    ROWS.forEach(function (r, i) {
      html += '<div class="h">' + r + '</div>';
      COLS.forEach(function (c, j) {
        var on = READS[test].some(function (p) { return p[0] === i && p[1] === j; });
        html += '<div class="cell' + (i === 1 ? ' obs' : '') + (on ? ' ' + test : '') + '">' + (on ? test : '') + '</div>';
      });
    });
    $('ra-grid').innerHTML = html;
    $('ra-grid').setAttribute('aria-label', test + ' reads ' + READS[test].map(function (p) { return 'row ' + ROWS[p[0]] + ' pair ' + COLS[p[1]]; }).join(' and '));
  }
  U.seg($('ra-seg'), Object.keys(NAMES), 'Rival ratification', function (o) { grid(NAMES[o]); }, 'Test');
  grid('R');

  var CONDS = [['i', '(i) Self-promotion resistance: ignores row a'], ['ii', '(ii) Reference freedom: ignores row ∅'], ['iii', '(iii) Agreement: if all rows coincide, C = 1 exactly when a has a positive margin']];
  var CANDS = [
    { n: '[ m<sub>a</sub>(a,b) &gt; 0 ]', t: 'self-ratification', fails: ['i'] },
    { n: '[ m<sub>&empty;</sub>(a,b) &gt; 0 ]', t: 'holdout', fails: ['ii'] },
    { n: '[ m<sub>b</sub>(a,b) &gt; 0 ]', t: 'rival ratification', fails: [] },
    { n: 'C = 0', t: 'constant', fails: ['iii'] }
  ];
  var on = { i: true, ii: true, iii: true };
  CONDS.forEach(function (c) {
    var lab = h('label', {}, '<input type="checkbox" checked> <span>' + c[1] + '</span>');
    lab.querySelector('input').addEventListener('change', function (ev) { on[c[0]] = ev.target.checked; cands(); });
    $('cond').appendChild(lab);
  });
  function cands() {
    $('cands').innerHTML = CANDS.map(function (c) {
      var bad = c.fails.filter(function (f) { return on[f]; });
      return '<div class="cand' + (bad.length ? ' out' : '') + '"><span>' + c.n + ' <span class="why">' + c.t + '</span></span>' + (bad.length ? '<span class="why">fails (' + bad.join(', ') + ')</span>' : pill('rob', 'admitted')) + '</div>';
    }).join('');
  }
  cands();

  /* ---------- ratification report calculator ---------- */
  var cN = $('c-n'), cR = $('c-r'), cPa = $('c-pa'), cPb = $('c-pb');
  var DEF = [4000, 0.95, 0.56, 0.44];
  function interval(p, r, n) {
    var m = 2 * p - 1, w = 1.96 * Math.sqrt(1 / n) * r;
    return { m: m, lo: r * m - (1 - r) - w, hi: r * m + (1 - r) + w, w: w };
  }
  function calc() {
    var N = +cN.value, r = +cR.value, pa = +cPa.value, pb = +cPb.value, n = Math.round(N * r);
    $('o-n').textContent = N.toLocaleString('en-US'); $('o-r').textContent = r.toFixed(2);
    $('o-pa').textContent = Math.round(pa * 100) + '%'; $('o-pb').textContent = Math.round(pb * 100) + '%';
    var A = interval(pa, r, n), B = interval(pb, r, n);
    var Wd = 420, Hd = 150, L = 0.7, x0 = 70, x1 = Wd - 20;
    function x(v) { return x0 + (Math.max(-L, Math.min(L, v)) + L) / (2 * L) * (x1 - x0); }
    var svg = s('svg', { viewBox: '0 0 ' + Wd + ' ' + Hd, role: 'img', 'aria-label': 'Intervals for the margin of a over b in arm a and arm b' });
    svg.appendChild(s('line', { x1: x(0), x2: x(0), y1: 14, y2: Hd - 30, stroke: '#0b2545', 'stroke-dasharray': '3 3' }));
    [-0.6, -0.3, 0, 0.3, 0.6].forEach(function (t) { svg.appendChild(s('text', { x: x(t), y: Hd - 14, 'text-anchor': 'middle', class: 'tick' }, (t > 0 ? '+' : '') + t)); });
    [[A, 'arm a', '#0072B2', 45], [B, 'arm b', '#D55E00', 90]].forEach(function (q) {
      var I = q[0], y = q[3];
      svg.appendChild(s('text', { x: 8, y: y + 4, class: 'lab' }, q[1]));
      svg.appendChild(s('line', { x1: x(I.lo), x2: x(I.hi), y1: y, y2: y, stroke: q[2], 'stroke-width': 8, 'stroke-linecap': 'round', opacity: .85 }));
      svg.appendChild(s('circle', { cx: x(r * I.m), cy: y, r: 5, fill: '#fff', stroke: '#0b2545', 'stroke-width': 2 }));
      svg.appendChild(s('text', { x: x1, y: y - 12, 'text-anchor': 'end', class: 'tick' }, '[' + f3(I.lo) + ', ' + f3(I.hi) + ']'));
    });
    $('ci').innerHTML = ''; $('ci').appendChild(svg);
    var unres = (A.lo <= 0 && A.hi >= 0) || (B.lo <= 0 && B.hi >= 0), out;
    if (unres) out = ['unr', 'Unresolved', 'An interval contains zero. Treated as lock-in.'];
    else {
      var cl = cell(A.lo, B.lo);
      out = cl[1] === 'rob' ? ['rob', 'Robust for ' + cl[0].charAt(0), 'Result stands: “approved across regimes.”'] :
        cl[1] === 'lock' ? ['lock', 'Lock-in', '“Users chose a” cannot be supported. Escalate to a process named in advance.'] :
          ['rev', 'Reversal', 'The re-vote is not used for retraining.'];
    }
    var o = $('c-out'); o.className = 'outcome ' + out[0]; o.innerHTML = '<div class="o1">' + out[1] + '</div><div class="o2">' + out[2] + '</div>';
    var G = A.m - B.m, minRes = ((1 - r) + A.w) / r;
    $('c-eps').innerHTML = 'Respondent margins ' + f2(A.m) + ' and ' + f2(B.m) + ', regime gap G = ' + G.toFixed(2) + '. A measured gap bounds exposure only from below: &epsilon; &ge; ' + (G >= 0 ? 'G' : '|G|') + '/4 = ' + (Math.abs(G) / 4).toFixed(3) + '. With ' + n.toLocaleString('en-US') + ' respondents per arm, respondent margins below about ' + minRes.toFixed(3) + ' in size stay unresolved.';
  }
  [cN, cR, cPa, cPb].forEach(function (el) { el.addEventListener('input', calc); });
  $('c-reset').addEventListener('click', function () { cN.value = DEF[0]; cR.value = DEF[1]; cPa.value = DEF[2]; cPb.value = DEF[3]; calc(); });
  calc();

  /* ---------- checklist ---------- */
  var CK = [
    ['Registered before results', 'comparator set, horizon τ, prompt bank, decision map'],
    ['Comparators include the prior version', 'and one rival nominated by a party other than the sponsor'],
    ['An auditor randomizes a consenting panel', 'across arms'],
    ['Each arm runs its released, frozen version', 'a degraded rival makes certificates easy'],
    ['τ matches the interval between steering decisions', 'a short τ can hide slow effects'],
    ['The auditor chooses the prompt bank', 'blind pairwise comparisons, same prompts in every arm'],
    ['Intention to treat', 'people who stopped using an arm’s model stay counted'],
    ['Bounds for nonresponse', 'and a registered correction when several pairs are tested'],
    ['Unresolved pairs follow lock-in', 'never a default to the incumbent'],
    ['Harmful topics excluded', 'consent names the assignment'],
    ['Spillover reduced', 'cluster assignment or a pre-launch trial'],
    ['Auditor holds assignments and raw votes', 'reruns are public amendments; a report lapses when a version changes']
  ];
  CK.forEach(function (c) {
    var lab = h('label', {}, '<input type="checkbox"> <span>' + c[0] + '<small>' + c[1] + '</small></span>');
    lab.querySelector('input').addEventListener('change', function (ev) { lab.classList.toggle('done', ev.target.checked); ck(); });
    $('ck').appendChild(lab);
  });
  function ck() {
    var n = document.querySelectorAll('#ck input:checked').length;
    $('ck-n').textContent = n === CK.length ? 'All ' + n + ' in place. The report certifies the panel frame, not all users.' : n + ' of ' + CK.length + ' in place';
    $('ck-b').style.width = (100 * n / CK.length) + '%';
  }
  ck();
})();
