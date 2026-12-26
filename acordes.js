// Aba Acordes: dicionário (todos os maiores, menores e com sétima, em mais de um desenho) e campo harmônico de cada tom.
// No fim, o metrônomo da aba do afinador.

const TIPO_NOME = { M: 'maior', m: 'menor', 7: 'com sétima' };
const TIPO_BOTAO = { M: 'Maior', m: 'Menor', 7: 'Com sétima' };
// armadura do tom maior com esta tônica: Ré♭, Mi♭, Lá♭ e Si♭ com bemóis, Fá♯ com sustenidos
const armaduraMaior = r => { const f = mod12(r * 7); return f > 6 ? f - 12 : f; };
const armaduraDe = (r, tipo) => armaduraMaior(tipo === 'm' ? r + 3 : r);
const nomeDoAcorde = (r, tipo) => nomeRaiz(r, armaduraDe(r, tipo)) + SUFIXO[tipo];

// desenhos com pestana a partir das formas de Mi e de Lá
const MOLDES = {
  mi: { M: ['022100', '134211'], m: ['022000', '134111'], 7: ['020100', '131211'], raiz: 4, nome: 'pestana na forma de Mi' },
  la: { M: ['x02220', '-12341'], m: ['x02210', '-13421'], 7: ['x02020', '-13141'], raiz: 9, nome: 'pestana na forma de Lá' },
};
function desenhosDe(r, tipo) {
  const lista = [{ forma: formaDe(r, tipo), nome: 'o mais usado' }];
  if (FACEIS[tipo + r]) lista.push({ forma: formaDe(r, tipo, true), nome: 'sem pestana' });
  for (const m of Object.values(MOLDES)) {
    const b = mod12(r - m.raiz); if (!b) continue;
    const [cs, ds] = m[tipo];
    const casas = [...cs].map(c => c === 'x' ? null : Number(c) + b);
    if (Math.max(...casas.filter(c => c !== null)) > 13) continue;
    const forma = { raiz: r, tipo, casas, dedos: [...ds].map(d => d === '-' ? 0 : Number(d)), pestana: b, baixo: casas.findIndex(c => c !== null) };
    if (!lista.some(d => d.forma.casas.join() === casas.join())) lista.push({ forma, nome: `${m.nome}, ${b}ª casa` });
  }
  return lista;
}

const ac = Object.assign({ raiz: 0, tipo: 'M', tom: 0, menor: false }, loja.ler('acordes', {}));
const salvarAc = () => loja.gravar('acordes', ac);

function botaoDiagrama(forma, nome, legenda, w = 104, h = 142) {
  const bt = document.createElement('button'), c = document.createElement('canvas'), leg = document.createElement('small');
  bt.setAttribute('aria-label', 'Ouvir ' + nome);
  leg.innerHTML = legenda; bt.append(c, leg);
  bt.addEventListener('click', () => {
    silenciar(); tocarBatida(notasDaForma(forma));
    bt.classList.add('soando'); setTimeout(() => bt.classList.remove('soando'), 500);
  });
  c.style.width = w + 'px'; c.style.height = h + 'px';
  requestAnimationFrame(() => pintarDiagrama(c, forma, nome, TEMA_PAPEL, w, h));
  return bt;
}

function renderAcordes() {
  // escolha da nota e do tipo
  $('dcTipos').innerHTML = TIPOS.map(t => `<button class="inst${t === ac.tipo ? ' ativo' : ''}" data-tipo="${t}"><b>${TIPO_BOTAO[t]}</b><small>${t === 'M' ? 'C, G, D' : t === 'm' ? 'Am, Em, Dm' : 'G7, D7, E7'}</small></button>`).join('');
  $('dcRaizes').innerHTML = Array.from({ length: 12 }, (_, r) => {
    const n = nomeDoAcorde(r, ac.tipo);
    return `<button class="${r === ac.raiz ? 'ativo' : ''}" data-raiz="${r}"><b>${n}</b><small>${nomePorExtenso(nomeRaiz(r, armaduraDe(r, ac.tipo)))}</small></button>`;
  }).join('');
  // o acorde escolhido
  const r = ac.raiz, tipo = ac.tipo, nome = nomeDoAcorde(r, tipo), tom = armaduraDe(r, tipo);
  const notas = TONS_TIPO[tipo].map(i => nomePorExtenso(nomeRaiz(r + i, tom)));
  const funcoes = tipo === 'm' ? ['tônica', 'terça menor', 'quinta'] : tipo === '7' ? ['tônica', 'terça', 'quinta', 'sétima menor'] : ['tônica', 'terça', 'quinta'];
  $('dcNome').textContent = nome;
  $('dcExtenso').textContent = `${nomePorExtenso(nome.replace(/m$|7$/, ''))} ${TIPO_NOME[tipo]}`;
  $('dcNotas').innerHTML = notas.map((n, i) => `<span><b>${n}</b><small>${funcoes[i]}</small></span>`).join('');
  $('dcDesenhos').innerHTML = '';
  desenhosDe(r, tipo).forEach(({ forma, nome: leg }, i) => {
    const bt = botaoDiagrama(forma, nome, leg, i ? 104 : 132, i ? 142 : 180);
    if (!i) bt.classList.add('principal-d');
    $('dcDesenhos').append(bt);
  });
  renderCampo();
}

// ---------- Campo harmônico ----------
const GRAUS_MAIOR = [[0, 'M', 'I'], [2, 'm', 'ii'], [4, 'm', 'iii'], [5, 'M', 'IV'], [7, 'M', 'V'], [7, '7', 'V7'], [9, 'm', 'vi']];
const GRAUS_MENOR = [[0, 'm', 'i'], [3, 'M', 'III'], [5, 'm', 'iv'], [7, 'm', 'v'], [7, '7', 'V7'], [8, 'M', 'VI'], [10, 'M', 'VII']];
const SEQUENCIAS = {
  maior: [['I – IV – V7 – I', ['I', 'IV', 'V7', 'I']], ['I – vi – IV – V', ['I', 'vi', 'IV', 'V']], ['I – V – vi – IV', ['I', 'V', 'vi', 'IV']]],
  menor: [['i – iv – V7 – i', ['i', 'iv', 'V7', 'i']], ['i – VI – III – VII', ['i', 'VI', 'III', 'VII']], ['i – VII – VI – V7', ['i', 'VII', 'VI', 'V7']]],
};
function acordesDoCampo() {
  const t = ac.tom, arm = armaduraMaior(ac.menor ? t + 3 : t);
  return (ac.menor ? GRAUS_MENOR : GRAUS_MAIOR).map(([g, tipo, grau]) => {
    const r = mod12(t + g);
    return { grau, nome: nomeRaiz(r, arm) + SUFIXO[tipo], forma: formaDe(r, tipo, true) };
  });
}
function renderCampo() {
  $('dcTom').innerHTML = Array.from({ length: 12 }, (_, t) => {
    const arm = armaduraMaior(ac.menor ? t + 3 : t), n = nomePorExtenso(nomeRaiz(t, arm)) + (ac.menor ? ' menor' : ' maior');
    return `<option value="${t}">${n} (${nomeRaiz(t, arm)}${ac.menor ? 'm' : ''})</option>`;
  }).join('');
  $('dcTom').value = ac.tom; $('dcModo').value = ac.menor ? 'menor' : 'maior';
  const campo = acordesDoCampo();
  $('dcCampo').innerHTML = '';
  for (const c of campo) $('dcCampo').append(botaoDiagrama(c.forma, c.nome, `<b>${c.grau}</b>`));
  $('dcSequencias').innerHTML = SEQUENCIAS[ac.menor ? 'menor' : 'maior'].map(([rot, gs], i) =>
    `<button class="secundario" data-seq="${i}">${rot}<small>${gs.map(g => campo.find(c => c.grau === g).nome).join(' – ')}</small></button>`).join('');
}
function tocarSequencia(i) {
  const campo = acordesDoCampo(), gs = SEQUENCIAS[ac.menor ? 'menor' : 'maior'][i][1];
  silenciar(); obterAudio();
  const t0 = audio.currentTime + 0.1, passo = 60 / 80;           // 80 batidas por minuto, 2 batidas por acorde
  gs.forEach((g, k) => {
    const f = campo.find(c => c.grau === g).forma, notas = notasDaForma(f);
    tocarBatida(notas, t0 + k * passo * 2, passo * 2 - 0.1);
    const baixo = notas.find(n => n !== null);
    tocarViolao(baixo, t0 + k * passo * 2 + passo, passo - 0.05, 0.3);
    setTimeout(() => {
      document.querySelectorAll('#dcCampo button').forEach(b => b.classList.toggle('soando', b.querySelector('small b')?.textContent === g));
    }, (t0 - audio.currentTime + k * passo * 2) * 1000);
  });
  setTimeout(() => document.querySelectorAll('#dcCampo button').forEach(b => b.classList.remove('soando')), (gs.length * passo * 2 + 0.2) * 1000);
}

$('dcTipos').addEventListener('click', e => { const b = e.target.closest('[data-tipo]'); if (!b) return; ac.tipo = b.dataset.tipo; salvarAc(); renderAcordes(); });
$('dcRaizes').addEventListener('click', e => {
  const b = e.target.closest('[data-raiz]'); if (!b) return;
  ac.raiz = Number(b.dataset.raiz); salvarAc(); renderAcordes();
  if (matchMedia('(max-width: 860px)').matches) $('dcNome').scrollIntoView({ behavior: 'smooth', block: 'start' });
  silenciar(); tocarBatida(notasDaForma(formaDe(ac.raiz, ac.tipo)));
});
$('dcOuvir').addEventListener('click', () => { silenciar(); tocarBatida(notasDaForma(formaDe(ac.raiz, ac.tipo))); });
$('dcArpejo').addEventListener('click', () => {
  silenciar(); obterAudio();
  notasDaForma(formaDe(ac.raiz, ac.tipo)).filter(n => n !== null).forEach((n, i) => tocarViolao(n, audio.currentTime + 0.05 + i * 0.32, 1.6, 0.36));
});
$('dcTom').addEventListener('change', () => { ac.tom = Number($('dcTom').value); salvarAc(); renderCampo(); });
$('dcModo').addEventListener('change', () => { ac.menor = $('dcModo').value === 'menor'; salvarAc(); renderCampo(); });
$('dcSequencias').addEventListener('click', e => { const b = e.target.closest('[data-seq]'); if (b) tocarSequencia(Number(b.dataset.seq)); });
$('dcUsarTom').addEventListener('click', () => { ac.tom = ac.raiz; ac.menor = ac.tipo === 'm'; salvarAc(); renderCampo(); $('dcCampoSec').scrollIntoView({ behavior: 'smooth' }); });

// ---------- Metrônomo ----------
const met = Object.assign({ bpm: 80, tempos: 4 }, loja.ler('metronomo', {}));
const Met = { ligado: false, proximo: 0, tempo: 0, timer: 0, fila: [], toques: [], quadro: 0 };
function renderMetronomo() {
  $('mBpm').value = met.bpm; $('mBpmTxt').textContent = met.bpm; $('mTempos').value = met.tempos;
  $('mLuzes').innerHTML = Array.from({ length: met.tempos }, (_, i) => `<i${i ? '' : ' class="forte"'}></i>`).join('');
  $('mNome').textContent = nomeAndamento(met.bpm);
}
function nomeAndamento(b) {
  return b < 60 ? 'Largo (bem lento)' : b < 76 ? 'Adágio (lento)' : b < 108 ? 'Andante (no passo)' : b < 120 ? 'Moderato' : b < 168 ? 'Alegro (rápido)' : 'Presto (muito rápido)';
}
function mudarBpm(v) {
  met.bpm = Math.max(30, Math.min(240, Math.round(v) || 80)); loja.gravar('metronomo', met);
  $('mBpm').value = met.bpm; $('mBpmTxt').textContent = met.bpm; $('mNome').textContent = nomeAndamento(met.bpm);
}
function agendarMetronomo() {
  while (Met.proximo < audio.currentTime + 0.12) {
    const forte = Met.tempo % met.tempos === 0;
    somClique(forte && met.tempos > 1, Met.proximo);
    Met.fila.push({ t: Met.proximo, i: Met.tempo % met.tempos });
    Met.proximo += 60 / met.bpm; Met.tempo++;
  }
}
function pintarMetronomo() {
  if (!Met.ligado) return;
  let atual = null;
  while (Met.fila.length && Met.fila[0].t <= audio.currentTime - latenciaSaida()) atual = Met.fila.shift();
  if (atual) [...$('mLuzes').children].forEach((e, i) => e.classList.toggle('aceso', i === atual.i));
  Met.quadro = requestAnimationFrame(pintarMetronomo);
}
function ligarMetronomo() {
  obterAudio();
  Object.assign(Met, { ligado: true, proximo: audio.currentTime + 0.08, tempo: 0, fila: [] });
  agendarMetronomo(); Met.timer = setInterval(agendarMetronomo, 25); pintarMetronomo();
  $('mLigar').textContent = 'Parar';
}
function pararMetronomo() {
  if (!Met.ligado) return;
  Met.ligado = false; clearInterval(Met.timer); cancelAnimationFrame(Met.quadro); silenciar();
  [...$('mLuzes').children].forEach(e => e.classList.remove('aceso'));
  $('mLigar').textContent = 'Ligar o metrônomo';
}
$('mLigar').addEventListener('click', () => Met.ligado ? pararMetronomo() : ligarMetronomo());
$('mBpm').addEventListener('input', () => mudarBpm(Number($('mBpm').value)));
document.querySelectorAll('[data-bpm]').forEach(b => b.addEventListener('click', () => mudarBpm(met.bpm + Number(b.dataset.bpm))));
$('mTempos').addEventListener('change', () => {
  met.tempos = Number($('mTempos').value); loja.gravar('metronomo', met); renderMetronomo();
  if (Met.ligado) Met.tempo = 0;
});
// bater o andamento: a média dos últimos toques
$('mBater').addEventListener('click', () => {
  const t = performance.now();
  Met.toques = Met.toques.filter(x => t - x < 2500); Met.toques.push(t);
  if (Met.toques.length >= 2) {
    const d = (Met.toques.at(-1) - Met.toques[0]) / (Met.toques.length - 1);
    mudarBpm(60000 / d);
  }
});
renderMetronomo();
