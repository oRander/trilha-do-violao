// Batidas com ritmo: para baixo (D) e para cima (U), encaixadas no compasso de cada música.
// Cada posição é meia batida (no 6/8, um terço): "D.DU" = 1, 2, "e" do 2.
const RITMOS = {
  facil: { nome: 'Fácil', simples: { 2: 'D.DU', 3: 'D.D.DU', 4: 'D.D.D.DU' }, composto: 'D.U' },
  popular: { nome: 'Popular', simples: { 2: 'D.DU', 3: 'D.DUDU', 4: 'D.DU.UDU' }, composto: 'D.UDUD' },
  cheia: { nome: 'Cheia', simples: { 2: 'DUDU', 3: 'DUDUDU', 4: 'DUDUDUDU' }, composto: 'DUD' },
  minha: { nome: 'Minha batida' },
};
const temRitmo = qual => qual in RITMOS;
const compostoEm = ts => pulsoDe(ts) === 720;
const meiaBatida = ts => pulsoDe(ts) / (compostoEm(ts) ? 3 : 2);

// o desenho da batida para um compasso inteiro
function desenhoDoRitmo(ts, qual) {
  const tempos = Math.max(1, Math.round(nominal(ts) / pulsoDe(ts))), casas = tempos * (compostoEm(ts) ? 3 : 2);
  if (qual === 'minha') {
    const m = op.minhas?.[ts.join('/')];
    return typeof m === 'string' && m.length === casas && /^[DU.]+$/.test(m) ? m : desenhoDoRitmo(ts, 'popular');
  }
  const R = RITMOS[qual];
  if (compostoEm(ts)) return R.composto.repeat(casas).slice(0, casas);
  if (R.simples[tempos]) return R.simples[tempos];
  let s = '';                                        // 5, 6 ou mais tempos: junta grupos de 3 e de 2
  for (let n = tempos; n > 0;) { const g = n >= 3 && (n % 3 === 0 || n % 2) ? 3 : Math.min(2, n); s += g === 1 ? 'D.' : R.simples[g]; n -= g; }
  return s;
}

// as batidas de um acorde dentro de um compasso M, de ini até ate: [{ t, sentido, forte }]
function batidasDoRitmo(M, ini, ate, tpm100, novo, qual) {
  const passo = meiaBatida(M.ts), pad = desenhoDoRitmo(M.ts, qual), pulso = pulsoDe(M.ts);
  const corrido = passo * 60 / tpm100 < 0.19;        // andamento rápido demais para as meias batidas: ficam só os tempos
  const out = [];
  for (let i = 0; i < pad.length; i++) {
    const t = M.t + i * passo - M.pos0;
    if (t < ini - 2 || t >= ate - 5 || pad[i] === '.' || (corrido && (i * passo) % pulso)) continue;
    out.push({ t: Math.max(t, ini), sentido: pad[i], forte: i === 0 });
  }
  // o acorde novo sempre soa quando entra, mesmo onde a batida teria um silêncio
  if (novo && !(out[0]?.t <= ini + 2)) {
    while (out.length && out[0].t - ini < passo * 0.6) out.shift();
    const pos = (M.pos0 + ini - M.t) % pulso;
    out.unshift({ t: ini, sentido: pos < 2 || compostoEm(M.ts) ? 'D' : 'U', forte: pos < 2 });
  }
  return out;
}

// seta desenhada (as das fontes mudam de um aparelho para outro)
function seta(ctx, x, y, h, paraBaixo) {
  const s = paraBaixo ? 1 : -1, w = h * 0.36;
  ctx.beginPath();
  ctx.moveTo(x, y + s * h / 2); ctx.lineTo(x - w, y + s * h * 0.02); ctx.lineTo(x - w * 0.34, y + s * h * 0.02);
  ctx.lineTo(x - w * 0.34, y - s * h / 2); ctx.lineTo(x + w * 0.34, y - s * h / 2); ctx.lineTo(x + w * 0.34, y + s * h * 0.02);
  ctx.lineTo(x + w, y + s * h * 0.02); ctx.closePath(); ctx.fill();
}

const COR_CIMA = '#86a9cf';
// batida que repete o acorde: uma faixa fina com a seta. Para cima, só nas cordas agudas.
function desenharRitmo(ctx, n, y, geo, errada) {
  const { x0, larg, faixa } = geo, baixo = n.sentido === 'D', de = baixo ? 0 : 2, h = 26;
  ctx.fillStyle = errada ? '#5a4236' : baixo ? '#e8dfcc' : COR_CIMA;
  rRect(ctx, x0 + 3 + faixa * de, y - h / 2, larg - 6 - faixa * de, h, 5); ctx.fill();
  ctx.fillStyle = errada ? '#a08d78' : '#1a0f0a';
  for (let i = de; i < 6; i++) if (n.midis[i] !== null) seta(ctx, x0 + faixa * (i + 0.5), y, 17, baixo);
}

// o desenho da batida na tela: uma seta por posição, com a contagem embaixo
function pintarRitmo(el, pad, ts, editavel) {
  const comp = compostoEm(ts), por = comp ? 3 : 2;
  el.innerHTML = [...pad].map((c, i) => {
    const conta = i % por === 0 ? String(i / por + 1) : comp ? '·' : 'e', diz = { D: 'para baixo', U: 'para cima', '.': 'não toca' }[c];
    const d = c === '.' ? '' : `<svg viewBox="0 0 20 26" aria-hidden="true"><path ${c === 'U' ? 'transform="rotate(180 10 13)"' : ''} d="M7.5 1h5v13H19l-9 11L1 14h6.5z"/></svg>`;
    const dentro = `<span class="${c === 'U' ? 'cima' : ''}">${d}</span><small>${conta}</small>`;
    return editavel ? `<button type="button" data-i="${i}" aria-label="Posição ${conta} do compasso: ${diz}">${dentro}</button>` : `<i title="${diz}">${dentro}</i>`;
  }).join('');
}
function mudarMinhaBatida(ts, i) {
  const pad = [...desenhoDoRitmo(ts, 'minha')];
  pad[i] = { D: 'U', U: '.', '.': 'D' }[pad[i]];
  if (pad.every(c => c === '.')) return;             // precisa sobrar ao menos uma
  op.minhas = { ...op.minhas, [ts.join('/')]: pad.join('') }; salvarOpcoes();
}

// quadro da batida: as setas do compasso de agora, com um cursor que anda junto
function desenharQuadroBatida(ctx, g, x, y, w, h) {
  const B = J.barras;
  let i = 0; while (i + 1 < B.length && B[i + 1] <= g + 1) i++;
  // compassos partidos (repetição, fim de linha) e a pausa entre estrofes não esticam o quadro
  const ini = B[i], pausa = J.pausas.find(p => p.ini >= ini && p.ini < (B[i + 1] ?? J.tFim)), fim = pausa ? pausa.ini : B[i + 1] ?? J.tFim;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.strokeStyle = '#c9b69a66'; ctx.lineWidth = 1; rRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 7); ctx.stroke();
  const m = 16, X = t => x + m + (t - ini) / (fim - ini) * (w - m * 1.4);
  const alt = Math.max(10, Math.min(22, J.menorVao * J.tpm / 60 / (fim - ini) * (w - m * 1.4) * 1.2));
  let nome = null, xNome = -99;
  for (const n of J.notas) {
    if (n.t < ini - 1) { nome = n.acorde.nome; continue; }
    if (n.t >= fim - 1) break;
    const px = X(n.t), feita = n.estado && n.estado !== 'erro';
    ctx.globalAlpha = n.t < g - 1 ? 0.45 : 1;
    ctx.fillStyle = n.estado === 'erro' ? '#d97a66' : n.sentido === 'U' ? COR_CIMA : feita ? '#f1c75b' : '#e8dfcc';
    seta(ctx, px, y + h - 17, alt, n.sentido === 'D');
    if ((n.acorde.nome !== nome || xNome < 0) && px - xNome > 26) { ctx.globalAlpha = 1; ctx.fillStyle = '#f1c75b'; ctx.font = `700 12px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText(n.acorde.nome, px, y + 11); xNome = px; }
    nome = n.acorde.nome;
  }
  ctx.globalAlpha = 1;
  if (g >= ini && g < fim) { ctx.fillStyle = '#f1a13b'; ctx.fillRect(X(g) - 1, y + 6, 2, h - 12); }
}

// ---------- Ouvir e treinar uma batida ----------
// toca o desenho em volta, com um clique por tempo, e acende cada posição na hora em que soa.
// tpm: ticks por minuto. contagem: um compasso só de cliques antes. violao: false deixa o som por conta de quem treina.
function tocarDesenho(el, pad, ts, tpm, midis, { voltas = 4, contagem = false, violao = true, aoFim, aoQuadro } = {}) {
  obterAudio(); silenciar();
  const vez = vezDoSom, passo = meiaBatida(ts) * 60 / tpm, por = compostoEm(ts) ? 3 : 2, n = pad.length;
  const t0 = audio.currentTime + 0.2 + (contagem ? n * passo : 0), fim = t0 + voltas * n * passo, toques = [];
  for (let k = contagem ? -n : 0; k < voltas * n; k++) {
    const i = (k + n) % n, t = t0 + k * passo;
    if (i % por === 0) somClique(i === 0, t);
    if (k < 0 || pad[i] === '.') continue;
    let livre = 1, desce = 0;
    while (livre < n && pad[(i + livre) % n] === '.') livre++;
    do desce++; while (desce < n && pad[(i + desce) % n] !== 'D');
    toques.push({ t, i, sentido: pad[i], dur: livre * passo, durBaixo: desce * passo });
    if (violao) tocarRitmo(midis, t, pad[i] === 'D', i === 0, livre * passo, desce * passo);
  }
  const quadro = () => {
    const parou = vez !== vezDoSom, t = audio.currentTime - latenciaSaida(), k = Math.floor((t - t0) / passo);
    const acaba = parou || t >= fim + 0.15;
    [...el.children].forEach((c, i) => c.classList.toggle('agora', !acaba && k >= 0 && k < voltas * n && i === k % n));
    if (acaba) { aoFim?.(parou); return; }
    aoQuadro?.(t, t0);
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
  return { toques, t0, passo };
}

// treino das lições: um compasso de contagem e quatro para a pessoa bater junto
const JANELA_TREINO = 0.14;
let treinoRitmo = null;
function montarTreinoRitmo(caixa, { pad, ts, bpm, acorde }, aoConcluir) {
  const { raiz, tipo } = lerAcorde(acorde), midis = notasDaForma(formaDe(raiz, tipo, true)), tpm = bpm * pulsoDe(ts);
  caixa.innerHTML = `<h3>Prática</h3><p>Ouça a batida e depois faça junto: toque no botão (ou aperte <kbd>espaço</kbd>) a cada seta. Para concluir, acerte 75%.</p>
    <div class="setas" id="rtSetas"></div><p class="a-pergunta" id="rtTxt" aria-live="polite"></p>
    <div class="linha-botoes"><button class="principal" id="rtComecar">Começar</button><button class="link" id="rtOuvir">Ouvir a batida</button></div>
    <button class="bater" id="rtBater" hidden>Bata aqui</button>`;
  pintarRitmo($('rtSetas'), pad, ts, false);
  const livre = () => { treinoRitmo = null; if ($('rtBater')) { $('rtBater').hidden = true; $('rtComecar').hidden = $('rtOuvir').hidden = false; } };
  $('rtOuvir').addEventListener('click', () => { $('rtTxt').textContent = ''; tocarDesenho($('rtSetas'), pad, ts, tpm, midis, { voltas: 2 }); });
  $('rtComecar').addEventListener('click', () => {
    $('rtComecar').hidden = $('rtOuvir').hidden = true; $('rtBater').hidden = false;
    const T = { certas: 0, sobras: 0, midis };
    const tempos = Math.round(nominal(ts) / pulsoDe(ts));
    Object.assign(T, tocarDesenho($('rtSetas'), pad, ts, tpm, midis, { contagem: true, violao: false,
      aoQuadro: (t, t0) => { if (t < t0) { const s = pad.length / tempos * T.passo; $('rtTxt').textContent = `Prepare-se: ${Math.min(tempos, Math.max(1, tempos - Math.ceil((t0 - t) / s) + 1))}`; } else if (/^Prep/.test($('rtTxt').textContent)) $('rtTxt').textContent = 'Agora!'; },
      aoFim: parou => {
        livre(); if (parou || !$('rtTxt')) return;
        const nota = T.certas / (T.toques.length + T.sobras), ok = nota >= 0.75;
        const media = T.desvios.length ? T.desvios.reduce((a, b) => a + b, 0) / T.desvios.length : 0;
        $('rtTxt').textContent = `${T.certas} de ${T.toques.length} no tempo${T.sobras ? `, ${T.sobras} a mais` : ''}. ` + (ok ? 'Muito bem!' : 'Ouça de novo e tente outra vez.') +
          (Math.abs(media) > 0.05 ? ` Você está um pouco ${media > 0 ? 'atrasado' : 'adiantado'}.` : '');
        $('rtComecar').textContent = 'Fazer de novo';
        if (ok) aoConcluir();
      } }), { desvios: [] });
    treinoRitmo = T;
  });
  $('rtBater').addEventListener('pointerdown', e => { e.preventDefault(); baterRitmo(); });
}
function baterRitmo() {
  const T = treinoRitmo; if (!T) return;
  const t = audio.currentTime - latenciaSaida();
  if (t < T.t0 - JANELA_TREINO) return;               // durante a contagem não vale nem atrapalha
  const alvo = T.toques.filter(x => !x.feito).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
  const bt = $('rtBater'), certo = alvo && Math.abs(alvo.t - t) <= Math.min(JANELA_TREINO, T.passo * 0.6);
  if (certo) { alvo.feito = true; T.certas++; T.desvios.push(t - alvo.t); tocarRitmo(T.midis, null, alvo.sentido === 'D', alvo.i === 0, alvo.dur, alvo.durBaixo); } else T.sobras++;
  bt.classList.remove('certo', 'errado'); void bt.offsetWidth; bt.classList.add(certo ? 'certo' : 'errado');
}
addEventListener('keydown', e => { if (e.key === ' ' && treinoRitmo) { e.preventDefault(); if (!e.repeat) baterRitmo(); } });
