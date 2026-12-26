// Harmonia: os desenhos dos acordes, o cálculo dos acordes a partir das quatro vozes do hino (Viterbi),
// a escolha do capotraste, o dedilhado e a leitura de uma cifra colada.

// ---------- O violão ----------
const CORDAS = [40, 45, 50, 55, 59, 64];                       // Mi Lá Ré Sol Si Mi, da grave para a aguda
const NOMES_CORDAS = ['Mi', 'Lá', 'Ré', 'Sol', 'Si', 'Mi'];
const CORES = ['#d9a441', '#d98a5f', '#d17c86', '#b09bd0', '#86a8cf', '#93b98a'];
const TONS_TIPO = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10] };
const TIPOS = ['M', 'm', '7'];
const SUFIXO = { M: '', m: 'm', 7: '7' };
const mod12 = n => ((n % 12) + 12) % 12;

// Um desenho por acorde: casas da 6ª à 1ª corda (x = não toca), dedos (1 a 4) e a casa da pestana.
// Índice = nota do acorde (0 = dó, 1 = dó♯...).
const FORMAS = {
  M: ['x32010 -32-1-', 'x46664 -12341 4', 'xx0232 ---132', 'x68886 -12341 6', '022100 -231--', '133211 134211 1',
    '244322 134211 2', '320003 21---3', '466544 134211 4', 'x02220 --123-', 'x13331 -12341 1', 'x24442 -12341 2'],
  m: ['x35543 -13421 3', 'x46654 -13421 4', 'xx0231 ---231', 'x68876 -13421 6', '022000 -23---', '133111 134111 1',
    '244222 134111 2', '355333 134111 3', '466444 134111 4', 'x02210 --231-', 'x13321 -13421 1', 'x24432 -13421 2'],
  7: ['x32310 -3241-', 'x46464 -13141 4', 'xx0212 ---213', 'xx1323 --1324', '020100 -2-1--', '131211 131211 1',
    '242322 131211 2', '320001 32---1', '464544 131211 4', 'x02020 --2-3-', 'x13131 -13141 1', 'x21202 -213-4'],
};
// na harmonia simples, Fá e Si menor sem pestana
const FACEIS = { 'M5': 'xx3211 --3211', 'm11': 'xx4432 --3421' };

function formaDe(raiz, tipo, facil) {
  raiz = mod12(raiz);
  const [cs, ds, p] = ((facil && FACEIS[tipo + raiz]) || FORMAS[tipo][raiz]).split(' ');
  const casas = [...cs].map(c => c === 'x' ? null : Number(c));
  return { raiz, tipo, casas, dedos: [...ds].map(d => d === '-' ? 0 : Number(d)), pestana: Number(p) || 0, baixo: casas.findIndex(c => c !== null) };
}
const notasDaForma = (forma, capo = 0) => forma.casas.map((c, i) => c === null ? null : CORDAS[i] + c + capo);

// ---------- Nomes: ♯ ou ♭ conforme o tom ----------
// tom = número de sustenidos (positivo) ou bemóis (negativo) da armadura
function nomeRaiz(pc, tom = 0) {
  let f = mod12(pc * 7);                                       // lugar no ciclo das quintas (dó = 0, sol = 1...)
  if (f > tom + 7) f -= 12;
  if (f < tom - 4) f += 12;
  if (f > 10) f -= 12; else if (f < -6) f += 12;                // nada de mi♯, dó♭ ou dobrado
  const alt = Math.floor((f + 1) / 7);
  return 'FCGDAEB'[((f + 1) % 7 + 7) % 7] + (alt > 0 ? '♯' : alt < 0 ? '♭' : '');
}
const nomeAcorde = (raiz, tipo, tom) => nomeRaiz(raiz, tom) + SUFIXO[tipo];
const PT = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
const nomePorExtenso = cifra => cifra.replace(/^[A-G]/, l => PT[l]);
// armadura depois de descer `capo` semitons (o tom dos desenhos)
function tomDosDesenhos(tom, capo) {
  if (!capo) return tom;
  let k = mod12(mod12(tom * 7 - capo) * 7);
  if (k > 6 || (k === 6 && tom < 0)) k -= 12;
  return k;
}
const nomeTom = (tom, menor) => nomePorExtenso(nomeRaiz(mod12(tom * 7) + (menor ? 9 : 0), tom)) + (menor ? ' menor' : ' maior');

// ---------- Tempos do compasso ----------
// pulso: a batida do compasso (semínima pontuada nos compassos x/8 compostos)
const pulsoDe = ts => ts[1] === 8 && ts[0] % 3 === 0 ? 720 : 1920 / ts[1];
function forcaDoTempo(ts, pos) {           // 0 = tempo forte, 1 = meio forte, 2 = fraco
  if (pos === 0) return 0;
  const k = Math.round(pos / pulsoDe(ts));
  if (pulsoDe(ts) === 720) return 1;
  if (ts[0] === 4) return k === 2 ? 1 : 2;
  if (ts[0] === 6 || ts[0] === 9) return k % 3 === 0 ? 1 : 2;
  return 2;
}

function temposDaPartitura(part) {
  const out = [];
  part.seq.forEach((s, k) => {
    const M = part.medidas[s.m], pulso = pulsoDe(M.ts), nom = nominal(M.ts), fim = s.inicio + M.len;
    const nova = k === 0 || s.estrofe !== part.seq[k - 1].estrofe;
    let t = s.inicio, pos = s.pos0;
    while (t < fim - 5) {
      const ate = Math.min(fim, t + (Math.floor(pos / pulso + 0.001) + 1) * pulso - pos);
      out.push({ a: t, b: ate, forca: Math.abs(pos % pulso) < 5 ? forcaDoTempo(M.ts, Math.round(pos % nom)) : 2, tom: M.tom, medida: k, nova: nova && t === s.inicio });
      pos += ate - t; t = ate;
    }
  });
  return out;
}

// ---------- Acordes pelas quatro vozes ----------
const NIVEIS = {
  completa: { troca: [0.4, 0.6, 0.95], setima: 0.08 },
  simples:  { troca: [1.0, 1.5, 2.6],  setima: 0.16 },
};

// bônus de cada acorde no tom: os do campo harmônico primeiro, depois as dominantes de passagem
function bonusNoTom(raiz, tipo, tonica, menor) {
  const g = mod12(raiz - tonica);
  if (menor) {
    if (tipo === 'm') return { 0: 0.2, 5: 0.14 }[g] ?? (g === 7 ? 0 : -0.3);
    if (tipo === 'M') return { 7: 0.12, 3: 0.12, 8: 0.1, 10: 0.08, 5: 0 }[g] ?? -0.25;
    return { 7: 0.2, 10: 0.08, 0: 0, 2: 0 }[g] ?? -0.15;
  }
  if (tipo === 'M') return { 0: 0.2, 5: 0.15, 7: 0.15, 2: -0.05, 10: -0.15 }[g] ?? -0.25;
  if (tipo === 'm') return { 9: 0.1, 2: 0.1, 4: 0 }[g] ?? -0.3;
  return { 7: 0.2, 2: 0.02, 9: 0.02, 4: 0.02, 0: 0, 11: -0.08 }[g] ?? -0.15;
}

function analisarHarmonia(part, nivel = 'completa') {
  const cfg = NIVEIS[nivel], tempos = temposDaPartitura(part), N = tempos.length;
  if (!N) return { tempos, acordes: [], menor: false, tom: 0 };
  // peso de cada nota em cada tempo, e quem é o baixo
  for (const x of tempos) Object.assign(x, { w: new Float32Array(12), total: 0, baixo: null, alturaBaixo: Infinity });
  for (const n of part.notas) {
    let lo = 0, hi = N - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tempos[m].a <= n.t + 1) lo = m; else hi = m - 1; }
    for (let i = lo; i < N && tempos[i].a < n.t + n.dur - 1; i++) {
      const x = tempos[i], ini = Math.max(n.t, x.a), dur = Math.min(n.t + n.dur, x.b) - ini;
      if (dur <= 1) continue;
      const noTempo = ini <= x.a + 1;
      const p = dur / (x.b - x.a) * (noTempo ? 1.3 : 0.6) * (n.partes?.length > 1 ? 1.5 : 1);   // nota fora do tempo pesa menos
      x.w[mod12(n.som)] += p; x.total += p;
      if (noTempo && n.som < x.alturaBaixo) { x.alturaBaixo = n.som; x.baixo = mod12(n.som); }
    }
  }
  // maior ou menor: o último baixo de cada trecho com a mesma armadura
  for (let i = 0; i < N;) {
    let j = i; while (j < N && tempos[j].tom === tempos[i].tom) j++;
    let u = j - 1; while (u > i && tempos[u].baixo === null) u--;
    const menor = tempos[u].baixo === mod12(tempos[i].tom * 7 + 9);
    for (let k = i; k < j; k++) { tempos[k].menor = menor; tempos[k].tonica = mod12(tempos[k].tom * 7 + (menor ? 9 : 0)); }
    i = j;
  }

  const E = [];
  for (const tipo of TIPOS) for (let raiz = 0; raiz < 12; raiz++) E.push({ raiz, tipo, tons: TONS_TIPO[tipo].map(t => mod12(raiz + t)) });
  const nota = (x, e) => {
    if (!x.total) return 0;
    let s = 0;
    for (let pc = 0; pc < 12; pc++) if (x.w[pc]) s += x.w[pc] / x.total * (e.tons.includes(pc) ? 1 : -1.2);
    // terça, quinta e sétima sem a raiz: é o acorde diminuto, que no violão se toca como dominante
    const diminuto = e.tipo === '7' && !x.w[e.tons[0]] && x.w[e.tons[1]] && x.w[e.tons[2]] && x.w[e.tons[3]];
    if (!x.w[e.tons[0]]) s -= diminuto ? 0.05 : 0.3;
    if (!x.w[e.tons[1]]) s -= 0.22;
    if (e.tipo === '7') s -= x.w[e.tons[3]] ? cfg.setima : 0.5;
    if (x.baixo !== null) {
      const i = e.tons.indexOf(x.baixo);
      s += [0.35, 0.05, -0.08, -0.1][i] ?? (diminuto ? -0.05 : -0.3);
    }
    return s + bonusNoTom(e.raiz, e.tipo, x.tonica, x.menor);
  };

  // Viterbi: a sequência com a maior soma de notas menos o custo das trocas
  let ant = E.map(e => nota(tempos[0], e));
  const volta = [];
  for (let i = 1; i < N; i++) {
    const x = tempos[i], custo = x.nova ? 0 : cfg.troca[x.forca];
    let melhor = 0; for (let k = 1; k < 36; k++) if (ant[k] > ant[melhor]) melhor = k;
    const fim = i === N - 1 || tempos[i + 1].nova;                 // a estrofe acaba na tônica
    const v = new Uint8Array(36), novo = E.map((e, k) => {
      const troca = ant[melhor] - custo;
      // passar de G para G7 (mesma raiz) custa a metade
      let de = melhor, val = troca;
      for (let q = 0; q < 3; q++) {
        const o = q * 12 + e.raiz, c = o === k ? 0 : custo * 0.5;
        if (ant[o] - c > val) { val = ant[o] - c; de = o; }
      }
      v[k] = de;
      return val + nota(x, e) + (fim && e.raiz === x.tonica && e.tipo === (x.menor ? 'm' : 'M') ? 0.4 : 0);
    });
    volta.push(v); ant = novo;
  }
  let k = ant.indexOf(Math.max(...ant));
  const caminho = [k];
  for (let i = N - 2; i >= 0; i--) { k = volta[i][k]; caminho.unshift(k); }

  const acordes = [];
  tempos.forEach((x, i) => {
    const e = E[caminho[i]], u = acordes[acordes.length - 1];
    if (u && u.raiz === e.raiz && u.tipo === e.tipo && !x.nova) u.dur = x.b - u.t;
    else acordes.push({ t: x.a, dur: x.b - x.a, raiz: e.raiz, tipo: e.tipo, tom: x.tom });
  });
  return { tempos, acordes, menor: tempos[0].menor, tom: tempos[0].tom };
}

// ---------- Capotraste ----------
// menos pestanas primeiro, com um pequeno custo por casa
function custoCapo(acordes, capo, facil) {
  let s = 0;
  for (const a of acordes) {
    const f = formaDe(a.raiz - capo, a.tipo, facil);
    if (f.pestana) s += 1; else if (facil && FACEIS[f.tipo + f.raiz]) s += 0.25;
  }
  return s / Math.max(1, acordes.length) * 10 + capo * 0.25;
}
function melhorCapo(acordes, facil) {
  let melhor = 0, menor = Infinity;
  for (let c = 0; c <= 7; c++) { const v = custoCapo(acordes, c, facil); if (v < menor - 1e-9) { menor = v; melhor = c; } }
  return melhor;
}

// ---------- Dedilhado ----------
// p no baixo do acorde; i, m, a nas cordas Sol, Si e Mi. O desenho depende de quantas notas cabem no trecho.
const PADROES = { 1: 'p', 2: 'pm', 3: 'pim', 4: 'pima', 5: 'pimam', 6: 'pimami', 7: 'pimiaim', 8: 'pimiaimi' };
const CORDA_DEDO = { i: 3, m: 4, a: 5 };
function padraoDedilhado(n, ts) {
  const grupo = ts[0] % 3 === 0 ? 6 : 8;
  let s = '';
  while (n > 0) { const k = Math.min(n, grupo); s += PADROES[k]; n -= k; }
  return s;
}

// ---------- Cifra colada ----------
const RE_ACORDE = /^([A-G])([#b♯♭]?)((?:maj|min|dim|aug|sus|add|m|M|º|°|ø|\+|-|[#b♯♭]?\d+[+-]?|\([^()\s]*\)|\/\d+[+-]?)*)(?:\/([A-G])([#b♯♭]?))?$/;
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// acorde complexo → o maior, menor ou com sétima que mais se parece com ele
function lerAcorde(txt) {
  const m = RE_ACORDE.exec(txt);
  if (!m) return null;
  const alt = a => a === '#' || a === '♯' ? 1 : a === 'b' || a === '♭' ? -1 : 0;
  const raiz = mod12(PC[m[1]] + alt(m[2])), q = m[3].replace(/♯/g, '#').replace(/♭/g, 'b');
  let resto = q, tons = new Set([0, 4, 7]);
  const tem = re => { if (re.test(resto)) { resto = resto.replace(re, ''); return true; } return false; };
  if (tem(/dim|º|°/)) tons = new Set([0, 3, 6, 9]);
  else if (tem(/ø/)) tons = new Set([0, 3, 6, 10]);
  else {
    if (tem(/7M|M7|maj7|7\+|maj9|maj/)) tons.add(11);
    if (tem(/^(min|m)/)) { tons.delete(4); tons.add(3); }
    if (tem(/b5|5-|5b/)) { tons.delete(7); tons.add(6); }
    if (tem(/#5|5\+|aug|^\+/)) { tons.delete(7); tons.add(8); }
    if (tem(/sus2/)) { tons.delete(4); tons.add(2); }
    if (tem(/sus4?|4/)) { tons.delete(4); tons.delete(3); tons.add(5); }
    if (tem(/7/) || /1[13]/.test(resto)) tons.add(10);
    if (tem(/9|add2|2/)) tons.add(2);
    if (tem(/6/)) tons.add(9);
    if (resto === '5') tons.delete(4);
  }
  const pcs = new Set([...tons].map(t => mod12(t + raiz)));
  let melhor = null, nota = -Infinity;
  // a mesma raiz na frente; depois a dominante (raiz uma terça abaixo), que resolve os diminutos
  for (const d of [0, -4, -5, 5, 3, 2, 1, 4, 6, -1, -2, -3]) for (const tipo of TIPOS) {
    const c = TONS_TIPO[tipo].map(t => mod12(raiz + d + t)), comuns = c.filter(p => pcs.has(p)).length;
    const v = 2 * comuns - (c.length - comuns) + (d === 0 ? 0.5 : 0);
    if (v > nota) { nota = v; melhor = { raiz: mod12(raiz + d), tipo }; }
  }
  // o nome guarda a grafia que a pessoa escreveu
  const nome = melhor.raiz === raiz ? m[1] + (alt(m[2]) > 0 ? '♯' : alt(m[2]) < 0 ? '♭' : '') + SUFIXO[melhor.tipo]
    : nomeAcorde(melhor.raiz, melhor.tipo, alt(m[2]) < 0 ? -4 : 0);
  return { ...melhor, nome, escrito: txt };
}

// só as linhas de acordes; o que não for acorde (letra, tablatura) é ignorado
function lerCifra(texto) {
  const acordes = [];
  let secao = '', ignoradas = 0, linhaDe = null;       // linhaDe: 1º acorde da linha que ainda espera a letra
  for (const bruta of texto.split(/\r?\n/)) {
    let linha = bruta.replace(/\u00a0/g, ' ').trim();
    if (!linha) continue;
    if (/^[A-Ga-g]?[#b]?\s*\|?-{2,}/.test(linha) || /^[A-Ga-g]\|/.test(linha)) continue;        // tablatura
    const rot = /^\[([^\]]+)\]\s*|^([^:\[\]]{2,40}):\s*/.exec(linha);
    if (rot) {
      const nome = (rot[1] || rot[2]).trim();
      if (/^(tom|tonalidade|capo|capotraste|afina|ritmo|compasso|bpm)/i.test(nome)) continue;
      linha = linha.slice(rot[0].length).trim();
      secao = nome;
      if (!linha) continue;
    }
    let vezes = 1;
    linha = linha.replace(/\s*\(?\b(?:(\d)\s*[xX]|[xX]\s*(\d))\)?\s*$/, (_, a, b) => { vezes = Math.min(8, Number(a || b) || 1); return ''; });
    const pedacos = linha.split(/[\s|]+/).map(p => /^\([^()]+\)$/.test(p) ? p.slice(1, -1) : p).filter(p => p && !/^[-–—.,:%/()]+$/.test(p));
    const lidos = pedacos.map(lerAcorde);
    if (!lidos.length || lidos.includes(null)) {
      ignoradas++;
      if (linhaDe !== null) { acordes[linhaDe].letra = linha; linhaDe = null; }
      continue;
    }
    linhaDe = acordes.length;
    for (let v = 0; v < vezes; v++) for (const a of lidos) acordes.push({ ...a, secao });
  }
  return { acordes, ignoradas };
}

// ---------- Desenho do acorde ----------
const TEMA_PAPEL = { linha: '#1d1915', fraco: '#5f574c', ponto: '#2f5a45', noPonto: '#f3ede1', nome: '#1d1915' };
const TEMA_JOGO = { linha: '#cdbfa8', fraco: '#a08d78', ponto: '#e8dfcc', noPonto: '#2a1610', nome: '#e8dfcc' };

function desenharAcorde(ctx, forma, x, y, w, h, tema, nome) {
  const topoNome = nome ? Math.min(h * 0.24, w * 0.34) : 0;
  const usadas = forma.casas.filter(c => c), max = Math.max(0, ...usadas), min = Math.min(...usadas, 99);
  const base = max <= 4 ? 1 : min, nC = 4;
  const margem = w * 0.17, larg = w - margem * 1.6, dx = larg / 5, x0 = x + margem;
  const yMarca = y + topoNome + h * 0.05, y0 = yMarca + Math.max(7, h * 0.055), alt = y + h - 2 - y0, dy = alt / nC;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (nome) { ctx.fillStyle = tema.nome; ctx.font = `700 ${Math.round(topoNome * 0.86)}px "Fraunces", Georgia, serif`; ctx.fillText(nome, x0 + larg / 2, y + topoNome * 0.45); }
  ctx.strokeStyle = tema.linha; ctx.fillStyle = tema.linha;
  for (let i = 0; i < 6; i++) { ctx.lineWidth = Math.max(0.8, 1.9 - i * 0.2) * w / 110; ctx.beginPath(); ctx.moveTo(x0 + i * dx, y0); ctx.lineTo(x0 + i * dx, y0 + alt); ctx.stroke(); }
  ctx.lineWidth = Math.max(0.7, w / 130); ctx.globalAlpha = 0.6;
  for (let c = 0; c <= nC; c++) { ctx.beginPath(); ctx.moveTo(x0, y0 + c * dy); ctx.lineTo(x0 + larg, y0 + c * dy); ctx.stroke(); }
  ctx.globalAlpha = 1;
  if (base === 1) ctx.fillRect(x0 - 1, y0 - Math.max(2, h * 0.02), larg + 2, Math.max(3, h * 0.03));
  else { ctx.fillStyle = tema.fraco; ctx.font = `600 ${Math.max(10, Math.round(w * 0.12))}px "Public Sans", sans-serif`; ctx.fillText(base + 'ª', x + margem * 0.38, y0 + dy / 2); }
  const r = Math.min(dx, dy) * 0.44;
  if (forma.pestana) {
    const ini = forma.casas.findIndex(c => c !== null), yy = y0 + (forma.pestana - base + 0.5) * dy;
    ctx.strokeStyle = tema.ponto; ctx.lineCap = 'round'; ctx.lineWidth = r * 1.7;
    ctx.beginPath(); ctx.moveTo(x0 + ini * dx, yy); ctx.lineTo(x0 + 5 * dx, yy); ctx.stroke();
  }
  forma.casas.forEach((c, i) => {
    const cx = x0 + i * dx;
    if (!c) {
      const t = Math.max(2.6, dx * 0.2), yy = yMarca - h * 0.01;
      ctx.strokeStyle = tema.fraco; ctx.lineCap = 'butt'; ctx.lineWidth = Math.max(1.2, w / 85); ctx.beginPath();
      if (c === null) { ctx.moveTo(cx - t, yy - t); ctx.lineTo(cx + t, yy + t); ctx.moveTo(cx + t, yy - t); ctx.lineTo(cx - t, yy + t); }
      else ctx.arc(cx, yy, t, 0, Math.PI * 2);
      ctx.stroke(); return;
    }
    const yy = y0 + (c - base + 0.5) * dy;
    if (!(forma.pestana === c && forma.dedos[i] === 1)) { ctx.fillStyle = tema.ponto; ctx.beginPath(); ctx.arc(cx, yy, r, 0, Math.PI * 2); ctx.fill(); }
    if (forma.dedos[i] && r > 6 && !(forma.pestana === c && forma.dedos[i] === 1 && i !== forma.baixo)) {
      ctx.fillStyle = tema.noPonto; ctx.font = `700 ${Math.round(r * 1.35)}px "Public Sans", sans-serif`; ctx.fillText(String(forma.dedos[i]), cx, yy + r * 0.08);
    }
  });
  ctx.restore();
}
