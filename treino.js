// Treino do braço: achar as notas e montar os acordes, tocando no violão (microfone) ou no braço desenhado.
// No fim, o relatório mostra o que errou e onde demorou mais. Aqui ficam também o afinador e as abas.

// ---------- Exercícios ----------
const NATURAIS = [0, 2, 4, 5, 7, 9, 11];
const alvoNota = (corda, casa, tom = 1) => { const m = CORDAS[corda] + casa, nome = nomePorExtenso(nomeRaiz(mod12(m), tom)); return { m, corda, casa, nome, rotulo: `${nome}, corda ${nomeCorda(corda)}` }; };
const nomeCorda = i => i === 0 ? 'Mi grave' : i === 5 ? 'Mi aguda' : NOMES_CORDAS[i];
const lugares = (cordas, ate, serve) => cordas.flatMap(c => [...Array(ate + 1).keys()].filter(f => serve(mod12(CORDAS[c] + f), f, c)).map(f => alvoNota(c, f)));
// 1ª posição sem repetir a mesma nota: na corda Sol vai até a casa 3, nas outras até a 4
const posicao1 = (cordas, serve) => lugares(cordas, 4, (pc, f, c) => serve(pc) && !(f === 4 && c === 3) && !(f > 3 && serve === natural));
const natural = pc => NATURAIS.includes(pc);
const MAIOR = [0, 2, 4, 5, 7, 9, 11, 12], MENOR = [0, 2, 3, 5, 7, 8, 10, 12];
const escala = (nome, m0, tom, menor = false) => ({ id: (menor ? 'escm' : 'esc') + m0, nome: `Escala de ${nome} ${menor ? 'menor' : 'maior'}`,
  desc: menor ? 'A escala menor natural: uma oitava, subindo e descendo, na 1ª posição.' : 'Uma oitava, subindo e descendo, na 1ª posição.',
  alvos: () => { const s = (menor ? MENOR : MAIOR).map(d => { const { corda, casa } = casaDaNota(m0 + d); return alvoNota(corda, casa, tom); }); return [...s, ...s.slice(0, -1).reverse()]; } });
// as notas de um acorde, corda por corda, da mais grave que ele usa até a Mi aguda
const arpejo = cifra => { const f = alvoAcorde(cifra).forma; return f.casas.flatMap((c, i) => c === null ? [] : [alvoNota(i, c, f.tipo === 'm' ? 0 : 1)]); };

function sortear(base, n) {         // todos aparecem antes de repetir, e nunca dois iguais seguidos
  const out = [];
  while (out.length < n) {
    const saco = [...base];
    while (saco.length && out.length < n) {
      let i = Math.floor(Math.random() * saco.length);
      if (saco.length > 1 && saco[i].rotulo === out[out.length - 1]?.rotulo) i = (i + 1) % saco.length;
      out.push(saco.splice(i, 1)[0]);
    }
  }
  return out;
}

function alvoAcorde(cifra, facil = true) {
  const { raiz, tipo, nome } = lerAcorde(cifra), forma = formaDe(raiz, tipo, facil);
  return { acorde: true, nome, rotulo: nome, raiz, tipo, forma, midis: notasDaForma(forma) };
}
const acordes = lista => lista.split(' ').map(c => alvoAcorde(c));

const EX_NOTAS = [
  { id: 'soltas', nome: 'Cordas soltas', desc: 'As seis cordas, sorteadas. É o começo de tudo.', alvos: () => sortear(lugares([0, 1, 2, 3, 4, 5], 0, () => true), 12) },
  { id: 'graves', nome: 'Cordas graves', desc: 'Notas naturais nas cordas Mi, Lá e Ré, até a 3ª casa.', alvos: () => sortear(posicao1([0, 1, 2], natural), 16) },
  { id: 'agudas', nome: 'Cordas agudas', desc: 'Notas naturais nas cordas Sol, Si e Mi, até a 3ª casa.', alvos: () => sortear(posicao1([3, 4, 5], natural), 16) },
  { id: 'naturais', nome: 'Notas naturais', desc: 'Dó, Ré, Mi, Fá, Sol, Lá e Si nas seis cordas, até a 3ª casa.', alvos: () => sortear(posicao1([0, 1, 2, 3, 4, 5], natural), 20) },
  { id: 'cromatica', nome: 'Casa por casa', desc: 'A corda Lá inteira, da corda solta à 12ª casa e de volta: cada casa sobe meio tom.', casas: 12,
    alvos: () => { const s = [...Array(13).keys()].map(f => alvoNota(1, f, 4)); return [...s, ...s.slice(0, -1).reverse()]; } },
  escala('Dó', 48, 0), escala('Sol', 43, 1), escala('Ré', 50, 2), escala('Lá', 45, 3), escala('Mi', 40, 4), escala('Fá', 41, -1),
  escala('Lá', 45, 0, true), escala('Mi', 40, 1, true), escala('Ré', 50, -1, true),
  { id: 'sustenidos', nome: 'Notas com sustenido', desc: 'As notas entre as naturais, na 1ª posição.', alvos: () => sortear(posicao1([0, 1, 2, 3, 4, 5], pc => !natural(pc)).map(a => alvoNota(a.corda, a.casa, 4)), 16) },
  { id: 'bemois', nome: 'Notas com bemol', desc: 'As mesmas notas do meio, com o nome em bemol: Ré♭ é Dó♯, Mi♭ é Ré♯...', alvos: () => sortear(posicao1([0, 1, 2, 3, 4, 5], pc => !natural(pc)).map(a => alvoNota(a.corda, a.casa, -4)), 16) },
  { id: 'unissonos', nome: 'Mesma nota, outro lugar', desc: 'A 5ª casa de cada corda é a próxima corda solta (na corda Sol, a 4ª). É assim que se afina de ouvido.',
    alvos: () => [0, 1, 2, 3, 4].flatMap(c => [alvoNota(c, c === 3 ? 4 : 5), alvoNota(c + 1, 0)]) },
  { id: 'arpejos', nome: 'Arpejos', desc: 'As notas dos acordes C, Am, G, Em e D, uma corda de cada vez. Prepara a mão para o dedilhado.', alvos: () => ['C', 'Am', 'G', 'Em', 'D'].flatMap(arpejo) },
  { id: 'meio', nome: 'Meio do braço', desc: 'Notas naturais da 5ª à 9ª casa, nas seis cordas.', casas: 9, alvos: () => sortear(lugares([0, 1, 2, 3, 4, 5], 9, (pc, f) => f >= 5 && natural(pc)), 16) },
  { id: 'inteiro', nome: 'Braço inteiro', desc: 'Qualquer nota, em qualquer corda, até a 12ª casa.', casas: 12, alvos: () => sortear(lugares([0, 1, 2, 3, 4, 5], 12, () => true).map(a => alvoNota(a.corda, a.casa, 4)), 16) },
];
const EX_ACORDES = [
  { id: 'primeiros', nome: 'Primeiros acordes', desc: 'Em, Am, E, A e D: os mais fáceis, com dois ou três dedos.', alvos: () => sortear(acordes('Em Am E A D'), 10) },
  { id: 'pares', nome: 'Trocas de dois em dois', desc: 'Em e Am, D e A, A e E, G e C: vai e volta entre dois acordes até a mão decorar o caminho.', alvos: () => acordes('Em Am Em Am D A D A A E A E G C G C') },
  { id: 'maiores', nome: 'Acordes maiores', desc: 'C, A, G, E, D e F (sem pestana).', alvos: () => sortear(acordes('C A G E D F'), 12) },
  { id: 'menores', nome: 'Acordes menores', desc: 'Am, Em, Dm e Bm (sem pestana).', alvos: () => sortear(acordes('Am Em Dm Bm'), 12) },
  { id: 'setima', nome: 'Acordes com sétima', desc: 'A7, B7, C7, D7, E7 e G7.', alvos: () => sortear(acordes('A7 B7 C7 D7 E7 G7'), 12) },
  { id: 'trocaC', nome: 'Trocas em Dó', desc: 'C, Am, F, Dm e G7, na ordem em que aparecem nas músicas.', alvos: () => acordes('C Am F G7 C F G7 C Am Dm G7 C') },
  { id: 'trocaG', nome: 'Trocas em Sol', desc: 'G, Em, C, Am e D7.', alvos: () => acordes('G Em C D7 G C D7 G Em Am D7 G') },
  { id: 'trocaD', nome: 'Trocas em Ré', desc: 'D, Bm, G, Em e A7.', alvos: () => acordes('D Bm G A7 D G A7 D Bm Em A7 D') },
  { id: 'trocaA', nome: 'Trocas em Lá', desc: 'A, D, E7 e Bm.', alvos: () => acordes('A D E7 A Bm E7 A D A E7 A') },
  { id: 'trocaE', nome: 'Trocas em Mi', desc: 'E, A, B7 e C♯m (com pestana).', alvos: () => [...acordes('E A B7 E A E B7'), alvoAcorde('C#m', false), ...acordes('A B7 E')] },
  { id: 'trocaAm', nome: 'Trocas em Lá menor', desc: 'Am, Dm, E7, C, G e F.', alvos: () => acordes('Am Dm E7 Am C G F E7 Am') },
  { id: 'trocaF', nome: 'Trocas em Fá', desc: 'F, Dm, C7, B♭ e Gm (B♭ e Gm com pestana).', alvos: () => [...acordes('F Dm C7 F'), alvoAcorde('Bb', false), ...acordes('C7 F Dm'), alvoAcorde('Gm', false), ...acordes('C7 F')] },
  { id: 'pestanas', nome: 'Pestanas', desc: 'F, Bm, B♭, F♯m, B, Cm, Gm e C♯m, com o indicador deitado.', alvos: () => sortear('F Bm Bb F#m B Cm Gm C#m'.split(' ').map(c => alvoAcorde(c, false)), 12) },
];
const EXERCICIOS = [...EX_NOTAS, ...EX_ACORDES];

// ---------- Opções do treino ----------
const tOp = Object.assign({ ex: 'soltas', resp: 'toque', esconder: false }, loja.ler('treino', {}));
const salvarTreino = () => loja.gravar('treino', tOp);
const exAtual = () => EXERCICIOS.find(e => e.id === tOp.ex) || EXERCICIOS[0];
const chaveTreino = ex => `braco|${ex.id}|${tOp.resp}|${tOp.esconder ? 'escondido' : 'visivel'}`;

function renderTreino() {
  const recs = loja.ler('recordes', {}), atual = exAtual();
  const itens = l => l.map(e => {
    const r = recs[chaveTreino(e)];
    return `<button class="modo${e.id === atual.id ? ' ativo' : ''}" data-ex="${e.id}"><b>${e.nome}${r ? ` <em class="est">${estrelasTxt(r.estrelas)}</em>` : ''}</b><span>${e.desc}</span></button>`;
  }).join('');
  $('tNotas').innerHTML = itens(EX_NOTAS); $('tAcordes').innerHTML = itens(EX_ACORDES);
  document.querySelectorAll('#tResposta .inst').forEach(b => b.classList.toggle('ativo', b.dataset.resp === tOp.resp));
  $('tEsconder').checked = tOp.esconder;
  $('tExNome').textContent = atual.nome; $('tExDesc').textContent = atual.desc;
  const ac = EX_ACORDES.includes(atual);
  $('tComo').textContent = tOp.resp === 'mic'
    ? (ac ? 'Aparece um acorde por vez. Monte no violão e toque todas as cordas que soam, de uma vez.' : 'Aparece uma nota por vez. Toque no violão. Se errar, tente de novo até acertar.')
    : (ac ? 'Aparece um acorde por vez. Toque no braço desenhado em cada casa que o acorde usa, até ele ficar completo.' : 'Aparece uma nota por vez. Toque no lugar dela no braço desenhado: a corda e a casa certas.');
}
for (const id of ['tNotas', 'tAcordes']) $(id).addEventListener('click', e => {
  const b = e.target.closest('[data-ex]'); if (!b) return;
  tOp.ex = b.dataset.ex; salvarTreino(); pararTreino(); renderTreino();
  document.querySelector('#painelBraco .palco').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
$('tResposta').addEventListener('click', e => {
  const b = e.target.closest('[data-resp]'); if (!b) return;
  tOp.resp = b.dataset.resp; salvarTreino(); pararTreino(); renderTreino();
});
$('tEsconder').addEventListener('change', () => { tOp.esconder = $('tEsconder').checked; salvarTreino(); renderTreino(); });
document.querySelector('[data-ir-exercicios]').addEventListener('click', () => $('tNotas').scrollIntoView({ behavior: 'smooth' }));

// ---------- Execução ----------
const T = { ativo: false, ex: null, alvos: [], i: 0, res: [], feito: false, surdoAte: 0, postos: new Set(), marca: null, toques: [], quadro: 0, casas: 5 };

async function comecarTreino() {
  obterAudio(); pararTesteMic(); pararAfinador();
  const ex = exAtual(), id = ++T.quadro;
  if (tOp.resp === 'mic' && !await ligarMicrofone()) { $('tAviso').textContent = SEM_MIC; return; }
  if (id !== T.quadro) { desligarMicrofone(); return; }
  $('tAviso').textContent = '';
  const alvos = ex.alvos();
  Object.assign(T, { ativo: true, ex, alvos, i: -1, res: [], toques: [], marca: null,
    casas: ex.casas || Math.max(5, ...alvos.map(a => a.acorde ? Math.max(...a.forma.casas.map(c => c || 0)) : a.casa)) });
  $('tInicio').hidden = $('tRelatorio').hidden = $('tOpcoes').hidden = true; $('tAtivo').hidden = false;
  $('tNome').textContent = ex.nome; $('tBraco').classList.toggle('longo', T.casas > 7);
  proximoAlvo();
  if (innerWidth <= 860) $('tAtivo').scrollIntoView();
  requestAnimationFrame(() => passoTreino(id));
}
$('tComecar').addEventListener('click', comecarTreino);

function pararTreino() {
  const estava = T.ativo;
  T.ativo = false; T.quadro++;
  if (estava) desligarMicrofone();
  $('tAtivo').hidden = $('tRelatorio').hidden = true; $('tInicio').hidden = $('tOpcoes').hidden = false;
}
$('tParar').addEventListener('click', () => { if (T.res.length) terminarTreino(); else pararTreino(); });

function proximoAlvo() {
  if (++T.i >= T.alvos.length) { terminarTreino(); return; }
  const a = T.alvos[T.i];
  Object.assign(T, { feito: false, erros: 0, ouviu: false, inicio: audio.currentTime, postos: new Set(), marca: null, toques: [] });
  $('tProg').textContent = `${T.i + 1} de ${T.alvos.length}`;
  $('tCorda').textContent = a.acorde ? 'acorde' : `corda ${nomeCorda(a.corda)}`;
  $('tNota').innerHTML = a.nome.replace(/([♯♭]+)/, '<span class="acid">$1</span>');
  $('tDedo').textContent = a.acorde || tOp.esconder ? '' : a.casa ? `${a.casa}ª casa` : 'corda solta';
  falar(tOp.resp === 'mic' ? (a.acorde ? 'Monte e toque o acorde.' : 'Toque a nota.') : a.acorde ? 'Toque em cada casa do acorde.' : 'Toque no lugar da nota.');
  renderHistorico();
}
function falar(txt, tipo = '') { $('tLeitura').textContent = txt; $('tLeitura').className = 't-leitura ' + tipo; }

$('tOuvir').addEventListener('click', () => {
  const a = T.alvos[T.i]; if (!a || !T.ativo) return;
  silenciar();
  if (a.acorde) tocarBatida(a.midis, null, 1.6); else tocarViolao(a.m, null, 1.6);
  T.surdoAte = audio.currentTime + 2;          // o microfone não conta o som de exemplo
  T.ouviu = true;
});
$('tPular').addEventListener('click', () => { if (T.ativo && !T.feito) concluirAlvo(true); });

function concluirAlvo(pulou = false) {
  T.feito = true;
  const tempo = audio.currentTime - T.inicio, primeira = !pulou && !T.erros && !T.ouviu;
  T.res.push({ alvo: T.alvos[T.i], erros: T.erros, tempo, pulou, primeira });
  if (pulou) falar('Pulada.'); else falar(primeira ? 'Certo de primeira!' : 'Certo.', primeira ? 'ok' : 'quase');
  renderHistorico();
  const id = T.quadro;
  setTimeout(() => { if (T.ativo && T.feito && id === T.quadro) proximoAlvo(); }, T.alvos[T.i].acorde && tOp.resp === 'toque' ? 1000 : 600);
}
const mostrarLugar = () => !tOp.esconder || T.feito || T.erros >= 3;    // escondido, aparece depois de 3 erros

// ---------- Resposta pelo toque no braço ----------
function responderNoBraco(corda, casa) {
  const a = T.alvos[T.i];
  if (!T.ativo || T.feito || tOp.resp !== 'toque') return;
  const m = CORDAS[corda] + casa;
  if (!a.acorde) {
    tocarViolao(m, null, 0.9);
    if (corda === a.corda && casa === a.casa) { T.marca = null; concluirAlvo(); return; }
    T.erros++; T.marca = { corda, casa, t: performance.now() };
    falar(m === a.m ? `É a mesma nota, mas procure na corda ${nomeCorda(a.corda)}.`
      : corda !== a.corda ? `Aí é ${NOMES[mod12(m)]}. A corda é a ${nomeCorda(a.corda)}.`
        : `Aí é ${NOMES[mod12(m)]}. Vá para ${casa > a.casa ? 'uma casa menor' : 'uma casa maior'}.`, 'erro');
    return;
  }
  const f = a.forma, certa = f.casas[corda] === casa;
  if (!certa) {
    tocarViolao(m, null, 0.5, 0.25);
    T.erros++; T.marca = { corda, casa, t: performance.now() };
    falar(f.casas[corda] === null ? `A corda ${nomeCorda(corda)} não toca neste acorde.`
      : f.casas[corda] === 0 ? `A corda ${nomeCorda(corda)} fica solta neste acorde.` : `Não é essa casa na corda ${nomeCorda(corda)}.`, 'erro');
    return;
  }
  tocarViolao(m, null, 0.6, 0.3);
  if (f.pestana && casa === f.pestana) f.casas.forEach((c, i) => { if (c === casa) T.postos.add(i); });    // a pestana vai inteira
  T.postos.add(corda);
  const faltam = f.casas.filter((c, i) => c && !T.postos.has(i)).length;
  if (!faltam) { tocarBatida(a.midis, audio.currentTime + 0.25, 1.2); concluirAlvo(); }
  else falar(faltam === 1 ? 'Falta uma casa.' : `Faltam ${faltam} casas.`, 'ok');
}
$('tBraco').addEventListener('pointerdown', e => {
  if (!T.ativo) return;
  const r = $('tBraco').getBoundingClientRect(), g = geoBraco(r.width, r.height);
  const corda = Math.round((e.clientX - r.left - g.x0) / g.dx), y = e.clientY - r.top;
  const casa = y < g.y0 ? 0 : Math.floor((y - g.y0) / g.dy) + 1;
  if (corda >= 0 && corda < 6 && casa <= T.casas) responderNoBraco(corda, casa);
});

// ---------- Resposta pelo microfone ----------
function passoTreino(id) {
  if (!T.ativo || id !== T.quadro) return;
  requestAnimationFrame(() => passoTreino(id));
  if (tOp.resp === 'mic') ouvirTreino();
  desenharBraco();
}
function ouvirTreino() {
  for (const t of escutarToques()) if (!T.feito && t.t > T.inicio + 0.05 && t.t > T.surdoAte) T.toques.push(t);
  const a = T.alvos[T.i];
  T.toques = T.toques.filter(t => {
    if (T.feito) return false;
    let ouvido;
    if (a.acorde) {
      const o = acordeOuvido(t);
      if (!o) return true;
      if (toqueTemAcorde(t, a.midis, a.raiz, a.tipo)) { concluirAlvo(); return false; }
      ouvido = `Ouvi algo mais parecido com ${nomeAcorde(o.raiz, o.tipo, 0)}. Confira os dedos e se todas as cordas soam.`;
    } else {
      for (const tam of [4096, 8192]) {
        const N = notasDoToque(t, tam);
        if (!N) return true;
        if (toqueTemNota(t, a.m, tam)) { concluirAlvo(); return false; }
        if (tam === 8192) {
          if (N.maior < 0.02) return false;
          ouvido = N.qual === a.m ? 'Quase: a nota não soou limpa. Toque de novo.' : `Ouvi ${nomeMidi(N.qual)}. ${N.qual > a.m ? 'Está acima.' : 'Está abaixo.'}`;
        }
      }
    }
    T.erros++; falar(ouvido, 'erro');
    return false;
  });
}

function renderHistorico() {
  $('tHistorico').innerHTML = T.alvos.map((a, i) => {
    const r = T.res[i];
    const cls = r ? (r.pulou ? 'pulou' : r.primeira ? 'ok' : 'quase') : i === T.i ? 'atual' : '';
    return `<li class="${cls}">${r || i === T.i || !tOp.esconder ? a.nome : '·'}</li>`;
  }).join('');
}

// ---------- Desenho do braço ----------
function geoBraco(W, H) {
  const x0 = 46, dx = (W - x0 - 26) / 5, y0 = 58, dy = (H - y0 - 8) / T.casas;
  return { x0, dx, y0, dy };
}
function desenharBraco() {
  const c = $('tBraco'), ctx = c.getContext('2d'), dpr = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
  if (!W) return;
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const { x0, dx, y0, dy } = geoBraco(W, H), a = T.alvos[T.i], fim = y0 + dy * T.casas;
  const X = i => x0 + i * dx, Y = f => f === 0 ? y0 - 20 : y0 + (f - 0.5) * dy;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const mad = ctx.createLinearGradient(x0 - 16, 0, X(5) + 16, 0);
  mad.addColorStop(0, '#2b150d'); mad.addColorStop(0.5, '#422418'); mad.addColorStop(1, '#2b150d');
  ctx.fillStyle = mad; ctx.fillRect(x0 - 16, y0, 5 * dx + 32, fim - y0);
  ctx.fillStyle = '#d8c9ad66';                                                      // marcas do braço
  for (let f = 1; f <= T.casas; f++) {
    const bol = f === 12 ? [1.5, 3.5] : [3, 5, 7, 9].includes(f) ? [2.5] : [];
    for (const b of bol) { ctx.beginPath(); ctx.arc(X(b), Y(f), Math.min(7, dy * 0.18), 0, 7); ctx.fill(); }
  }
  ctx.fillStyle = '#cdbfa8'; for (let f = 1; f <= T.casas; f++) ctx.fillRect(x0 - 16, y0 + f * dy - 1, 5 * dx + 32, 2);
  ctx.fillStyle = '#1d1915'; ctx.fillRect(x0 - 18, y0 - 5, 5 * dx + 36, 6);         // pestana do braço
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = a && !a.acorde && a.corda === i ? '#f1d58a' : i < 3 ? '#c4a878' : '#cfc7b8';
    ctx.lineWidth = 3.4 - i * 0.45;
    ctx.beginPath(); ctx.moveTo(X(i), y0); ctx.lineTo(X(i), fim); ctx.stroke();
    ctx.fillStyle = '#1d1915'; ctx.font = `600 13px ${SERIF}`; ctx.fillText(NOMES_CORDAS[i], X(i), 9);
  }
  ctx.fillStyle = '#5f574c'; ctx.font = `600 12px ${SANS}`;
  for (let f = 1; f <= T.casas; f++) ctx.fillText(f, 14, Y(f));
  if (!a) return;

  const r = Math.max(9, Math.min(17, dx * 0.4, dy * 0.42));
  const ponto = (i, f, cor, tinta, txt) => {
    ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(X(i), Y(f), f ? r : Math.min(r, 13), 0, 7); ctx.fill();
    ctx.strokeStyle = '#f3ede1'; ctx.lineWidth = 1.5; ctx.stroke();
    if (txt) { ctx.fillStyle = tinta; ctx.font = `700 ${Math.round(r)}px ${SANS}`; ctx.fillText(txt, X(i), Y(f) + 1); }
  };
  if (a.acorde) {
    const f = a.forma, ver = mostrarLugar();
    if (ver) f.casas.forEach((v, i) => {
      if (v) return;
      ctx.strokeStyle = '#5f574c'; ctx.lineWidth = 2; ctx.beginPath();
      if (v === null) { ctx.moveTo(X(i) - 6, Y(0) - 6); ctx.lineTo(X(i) + 6, Y(0) + 6); ctx.moveTo(X(i) + 6, Y(0) - 6); ctx.lineTo(X(i) - 6, Y(0) + 6); }
      else ctx.arc(X(i), Y(0), 7, 0, 7);
      ctx.stroke();
    });
    if (ver && f.pestana) {
      ctx.strokeStyle = T.feito || T.postos.has(f.baixo) ? '#3d7159' : '#8fae9c88'; ctx.lineCap = 'round'; ctx.lineWidth = r * 1.5;
      ctx.beginPath(); ctx.moveTo(X(f.baixo), Y(f.pestana)); ctx.lineTo(X(5), Y(f.pestana)); ctx.stroke(); ctx.lineCap = 'butt';
    }
    f.casas.forEach((v, i) => {
      if (!v) return;
      const posto = T.postos.has(i) || T.feito;
      if (posto) ponto(i, v, '#2f5a45', '#f3ede1', String(f.dedos[i]));
      else if (ver) ponto(i, v, '#8fae9ccc', '#1d1915', String(f.dedos[i]));
    });
  } else if (mostrarLugar()) ponto(a.corda, a.casa, T.feito ? '#d9a441' : '#2f5a45', T.feito ? '#1d1915' : '#f3ede1', String(a.casa));
  if (T.marca && performance.now() - T.marca.t < 900) ponto(T.marca.corda, T.marca.casa, '#a8432f', '#f3ede1', '×');
}

// ---------- Relatório ----------
function terminarTreino() {
  T.ativo = false; T.quadro++;
  desligarMicrofone();
  const R = T.res, n = R.length || 1, primeiras = R.filter(r => r.primeira).length;
  const pct = primeiras / n, estrelas = pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.5 ? 1 : 0;
  const recs = loja.ler('recordes', {}), k = chaveTreino(T.ex);
  const novo = R.length === T.alvos.length && (!recs[k] || estrelas > recs[k].estrelas);
  if (novo) { recs[k] = { estrelas, pontos: Math.round(pct * 100) }; loja.gravar('recordes', recs); }

  // junta as vezes em que o mesmo alvo apareceu
  const grupos = new Map();
  for (const r of R) { const g = grupos.get(r.alvo.rotulo) || []; g.push(r); grupos.set(r.alvo.rotulo, g); }
  const linhas = [...grupos].map(([rotulo, rs]) => {
    const certas = rs.filter(r => !r.pulou);
    return { rotulo, vezes: rs.length, erros: rs.reduce((s, r) => s + r.erros, 0), pulos: rs.length - certas.length,
      tempo: certas.length ? certas.reduce((s, r) => s + r.tempo, 0) / certas.length : null };
  });
  const s1 = v => v === null ? '–' : v.toFixed(1).replace('.', ',') + ' s';
  const tempos = R.filter(r => !r.pulou).map(r => r.tempo), media = tempos.length ? tempos.reduce((a, b) => a + b, 0) / tempos.length : null;
  const erradas = linhas.filter(l => l.erros || l.pulos).sort((a, b) => b.erros + 2 * b.pulos - a.erros - 2 * a.pulos);
  const lentas = linhas.filter(l => l.tempo !== null).sort((a, b) => b.tempo - a.tempo).slice(0, 4);
  const tabela = (tit, cab, ls) => `<h3>${tit}</h3><table class="rel-tabela"><thead><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${ls.join('')}</tbody></table>`;

  $('tRelatorio').innerHTML = `
    <div class="estrelas">${[0, 1, 2].map(i => `<span class="${i < estrelas ? '' : 'apagada'}">★</span>`).join('')}</div>
    <h2 class="rel-titulo">${estrelas === 3 ? 'A mão já sabe o caminho' : estrelas === 2 ? 'Quase lá' : estrelas === 1 ? 'Bom começo' : 'Vamos devagar'}</h2>
    <p class="rel-sub">${T.ex.nome}${tOp.esconder ? ' · lugar escondido' : ''}${novo && estrelas ? ' · novo recorde' : ''}</p>
    <div class="numeros">
      <div><b>${primeiras}/${R.length}</b><small>de primeira</small></div>
      <div><b>${R.reduce((s, r) => s + r.erros, 0)}</b><small>erros</small></div>
      <div><b>${s1(media)}</b><small>tempo médio</small></div>
    </div>
    ${erradas.length ? tabela('O que você errou', ['Onde', 'Erros', 'Tempo'], erradas.slice(0, 8).map(l => `<tr><td>${l.rotulo}</td><td class="num alerta">${l.erros}${l.pulos ? ` · pulou ${l.pulos}` : ''}</td><td class="num">${s1(l.tempo)}</td></tr>`))
      : '<p class="texto">Nenhum erro.</p>'}
    ${lentas.length ? tabela('Onde demorou mais', ['Onde', 'Vezes', 'Tempo'], lentas.map(l => `<tr><td>${l.rotulo}</td><td class="num">${l.vezes}</td><td class="num">${s1(l.tempo)}</td></tr>`)) : ''}
    <p class="texto">${estrelas === 3 ? (tOp.esconder ? 'Muito firme. Passe para o próximo exercício.' : 'Agora esconda o lugar e tente de memória.')
      : erradas.length ? `Repita prestando atenção em ${erradas.slice(0, 2).map(l => l.rotulo).join(' e ')}.` : 'Repita até sair sem pular nem ouvir o exemplo.'}</p>
    <button id="tDeNovo" class="principal">Repetir o exercício</button>
    <button id="tVoltarEx" class="link">Escolher outro exercício</button>`;
  $('tDeNovo').addEventListener('click', comecarTreino);
  $('tVoltarEx').addEventListener('click', pararTreino);
  $('tAtivo').hidden = true; $('tRelatorio').hidden = false; $('tInicio').hidden = true; $('tOpcoes').hidden = false;
  renderTreino();
  if (typeof aoTerminarTreino === 'function') aoTerminarTreino(T.ex, R.length === T.alvos.length ? estrelas : 0);   // lição da trilha (aprender.js)
  if (innerWidth <= 860) $('tRelatorio').scrollIntoView();
}

// ---------- Afinador ----------
const Af = { ligado: false, quadro: 0, surdoAte: 0, certoDesde: null };
$('aCordas').innerHTML = CORDAS.map((m, i) => `<button data-corda="${i}" aria-label="Ouvir a corda ${nomeCorda(i)}"><b>${NOMES_CORDAS[i]}</b><small>${6 - i}ª</small></button>`).join('');
$('aCordas').addEventListener('click', e => {
  const b = e.target.closest('[data-corda]'); if (!b) return;
  obterAudio(); silenciar();
  tocarViolao(CORDAS[b.dataset.corda], null, 2.6, 0.6);
  Af.surdoAte = audio.currentTime + 3;         // não confunde o som de exemplo com a sua corda
  marcarCorda(Number(b.dataset.corda), false);
  if (Af.ligado) { $('aLeitura').textContent = 'Este é o som certo. Espere ele acabar e toque a sua.'; $('aLeitura').className = 't-leitura'; $('aAgulha').hidden = true; }
});
function marcarCorda(i, certa) {
  document.querySelectorAll('#aCordas button').forEach((b, k) => { b.classList.toggle('ativo', k === i && !certa); b.classList.toggle('certa', k === i && certa); });
  $('aNota').innerHTML = i === null ? '–' : `${NOMES_CORDAS[i]}<small>${6 - i}ª corda</small>`;
}
$('aLigar').addEventListener('click', async () => {
  if (Af.ligado) { pararAfinador(); return; }
  const id = ++Af.quadro;
  obterAudio(); pararTesteMic();
  if (!await ligarMicrofone()) { $('aLeitura').textContent = SEM_MIC; return; }
  if (id !== Af.quadro || location.hash !== '#afinador') { desligarMicrofone(); return; }
  mic.fMin = 58; mic.fMax = 460;
  Af.ligado = true; $('aLigar').textContent = 'Desligar'; $('aLeitura').textContent = 'Toque uma corda solta.';
  const passo = () => { if (!Af.ligado || id !== Af.quadro) return; requestAnimationFrame(passo); passoAfinador(); };
  passo();
});
function passoAfinador() {
  const d = lerAltura();
  if (!d || audio.currentTime < Af.surdoAte || mic.ultimos.length < 4) return;     // sem som novo, a última leitura fica na tela
  const L = lerCordaSolta(d.midi);
  marcarCorda(L.corda, L.certa);
  $('aAgulha').hidden = false; $('aAgulha').style.left = `${50 + Math.max(-50, Math.min(50, L.cents))}%`; $('aAgulha').classList.toggle('ok', L.certa);
  $('aLeitura').textContent = L.texto; $('aLeitura').className = 't-leitura ' + (L.certa ? 'ok' : 'quase');
}
// a corda solta mais perto da nota ouvida, e o que fazer com ela
function lerCordaSolta(midi) {
  let corda = 0;
  CORDAS.forEach((m, i) => { if (Math.abs(midi - m) < Math.abs(midi - CORDAS[corda])) corda = i; });
  const cents = (midi - CORDAS[corda]) * 100, c = Math.round(Math.abs(cents)), certa = c <= 5;
  const quanto = c > 60 ? 'bastante' : c > 20 ? '' : 'só um pouco';
  const texto = certa ? 'Afinada!' : `${cents > 0 ? 'Alta: afrouxe' : 'Baixa: aperte'}${quanto && ' ' + quanto} (${c} cents).`;
  return { corda, cents, certa, texto };
}
function pararAfinador() {
  Af.quadro++;
  if (!Af.ligado) return;
  Af.ligado = false; desligarMicrofone();
  Object.assign(mic, { fMin: 60, fMax: 1400 });
  $('aLigar').textContent = 'Ligar o afinador'; $('aLeitura').textContent = 'Ligue o microfone para começar.'; $('aLeitura').className = 't-leitura';
  $('aAgulha').hidden = true; marcarCorda(null, false);
}

// ---------- Abas ----------
const PAINEIS = { '#hinos': 'painelHinos', '#aprender': 'painelAprender', '#acordes': 'painelAcordes', '#cifra': 'painelCifra', '#braco': 'painelBraco', '#afinador': 'painelAfinador' };
function rota() {
  const aba = PAINEIS[location.hash] ? location.hash : '#hinos';
  if (!$('jogo').hidden) sair();               // o botão voltar do celular sai do jogo
  for (const [h, id] of Object.entries(PAINEIS)) $(id).hidden = h !== aba;
  document.querySelectorAll('.abas a').forEach(a => a.classList.toggle('ativa', a.getAttribute('href') === aba));
  pararTesteMic(); pararTreino(); pararAfinador(); pararMetronomo(); silenciar();
  if (aba === '#hinos' || aba === '#cifra') { $(PAINEIS[aba]).prepend($('ajustes')); renderMenu(); }
  if (aba === '#cifra') renderCifra();
  if (aba === '#braco') renderTreino();
  if (aba === '#aprender') renderAprender();
  if (aba === '#acordes') renderAcordes();
}
addEventListener('hashchange', rota);
rota();
