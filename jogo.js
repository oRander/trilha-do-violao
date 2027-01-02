// Trilha do Violão: a melodia, os acordes ou o dedilhado do hino descem por seis pistas (as cordas do violão),
// com a casa de cada nota. O órgão faz a introdução e acompanha.

const $ = id => document.getElementById(id);
const loja = {
  ler(k, padrao) { try { const v = localStorage.getItem('violao-' + k); return v === null ? padrao : JSON.parse(v); } catch { return padrao; } },
  gravar(k, v) { try { localStorage.setItem('violao-' + k, JSON.stringify(v)); } catch {} },
};

// ---------- Música ----------
const NOMES = ['Dó', 'Dó♯', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Si♭', 'Si'];
// nome pela "classe tonal" (tpc) do MuseScore, que diz a grafia certa (si♭ e não lá♯)
function nomePorTpc(tpc) {
  const letra = 'FCGDAEB'[((tpc + 1) % 7 + 7) % 7];
  const alt = Math.floor((tpc + 1) / 7) - 2;
  return PT[letra] + (alt > 0 ? '♯'.repeat(alt) : '♭'.repeat(-alt));
}
const nomeMidi = m => NOMES[mod12(Math.round(m))] + (Math.floor(Math.round(m) / 12) - 1);
const VOZES = ['Soprano', 'Contralto', 'Tenor', 'Baixo'];
const DESLOC_VOZ = [-12, -12, 0, 0];           // soprano e contralto uma oitava abaixo, para caber na 1ª posição
const VALOR = { 'colcheia': 1, 'semínima': 2, 'semínima pontuada': 3, 'mínima': 4, 'mínima pontuada': 6, 'semibreve': 8 };
const ESTILOS = { melodia: 'Melodia', acordes: 'Acordes', dedilhado: 'Dedilhado' };
const SERIF = '"Fraunces", Georgia, serif', SANS = '"Public Sans", system-ui, sans-serif';
const TECLAS = ['s', 'd', 'f', 'j', 'k', 'l'];

// a corda mais aguda em que a nota cabe (na 1ª posição sempre que ela existir lá)
function casaDaNota(m) {
  while (m < CORDAS[0]) m += 12;
  for (let i = 5; i >= 0; i--) if (m >= CORDAS[i]) return { m, corda: i, casa: m - CORDAS[i] };
}

// ---------- Hinos ----------
const hinos = HINARIO5.map(([t, numero, titulo, compassos, figura, min, max]) => ({
  key: `${t}${numero}`, numero, titulo, compassos, figura, min, max, arquivo: t === 'c' ? 'coro' : 'hino',
  num: t === 'c' ? `C${numero}` : String(numero), rotulo: t === 'c' ? `Coro ${numero}` : `Hino ${numero}`,
}));
// ---------- Hinos avulsos ----------
const avulsos = AVULSOS.map(([numero, titulo, capo, texto, bpm, compasso]) => ({ key: `a${numero}`, num: String(numero), titulo, rotulo: `Avulso ${numero}`, capo, texto, bpm, compasso }));
const ajusteAvulso = a => ({ bpm: a.bpm || 70, compasso: a.compasso || '4/4', ...loja.ler('avulsos', {})[a.key] });
function cifraDoAvulso(a) {
  const acordes = a.texto.split('\n').flatMap(l => {
    const [secao, seq] = l.split(': ');
    return seq.split(' ').map(x => { const [ac, n] = x.split('*'); return { ...lerAcorde(ac), secao, meios: Number(n || 1) }; });
  });
  return { nome: a.titulo, capo: a.capo, acordes, ...ajusteAvulso(a) };
}
// o tom maior que mais combina com os acordes, em quintas (só para escolher entre ♯ e ♭)
function tomDosAcordes(acordes) {
  let melhor = 0, nota = -Infinity;
  for (let k = -5; k <= 6; k++) {
    const t = mod12(k * 7), v = acordes.reduce((s, a) => s + (TONS_TIPO[a.tipo].slice(0, 3).every(x => [0, 2, 4, 5, 7, 9, 11].includes(mod12(a.raiz + x - t))) ? 1 : 0), 0);
    if (v > nota) { nota = v; melhor = k; }
  }
  return melhor;
}
function figuraReal(h) {
  const [n, d] = h.compassos[0].split('/').map(Number);
  return d === 8 && n % 3 === 0 && n > 3 && h.figura === 'semínima' ? 'semínima pontuada' : h.figura;
}
const cachePartituras = new Map();
async function buscarPartitura(h) {
  if (!cachePartituras.has(h.key)) {
    const r = await fetch(urlPartitura('do', h.arquivo, h.numero));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    cachePartituras.set(h.key, { part: lerPartitura(await r.text()), harmonia: {} });
  }
  return cachePartituras.get(h.key);
}

// ---------- Opções ----------
const op = Object.assign({
  estilo: 'melodia', voz: 0, batida: 'acorde', harmonia: 'simples', capo: 'auto', modo: 'teclado', vel: 100,
  estrofes: '1', pausaEstrofe: '2', intro: true, acomp: true, melodia: false, volume: 0.8, lista: 'hinario', atraso: 0, letra: true, clique: false,
}, loja.ler('opcoes', {}));
const salvarOpcoes = () => loja.gravar('opcoes', op);
mudarVolumeOrgao(op.volume);
atrasoMedido = op.atraso / 1000;
const abaCifra = () => location.hash === '#cifra';
const soAcordes = () => abaCifra() || op.lista === 'avulsos';      // sem partitura, não há melodia
const estiloDe = cifra => cifra && op.estilo === 'melodia' ? 'acordes' : op.estilo;

const opcoesCapo = (auto = true) => (auto ? '<option value="auto">Automático (menos pestanas)</option>' : '') +
  [0, 1, 2, 3, 4, 5, 6, 7].map(c => `<option value="${c}">${c ? c + 'ª casa' : 'Sem capotraste'}</option>`).join('');
$('capo').innerHTML = opcoesCapo();
$('cfCapo').innerHTML = opcoesCapo(false);

function renderMenu() {
  const cifra = soAcordes(), est = estiloDe(cifra), mel = est === 'melodia';
  $('ajustes').classList.toggle('sem-hino', cifra);
  document.querySelectorAll('#estilos .inst').forEach(b => {
    b.classList.toggle('ativo', b.dataset.estilo === est);
    b.hidden = cifra && b.dataset.estilo === 'melodia';
  });
  $('estilos').className = 'segmentos ' + (cifra ? 'dois' : 'tres');
  $('cVoz').hidden = !mel; $('cBatida').hidden = est !== 'acordes'; $('cHarmonia').hidden = mel; $('cCapo').hidden = mel || abaCifra();
  document.querySelectorAll('#listas .inst').forEach(b => b.classList.toggle('ativo', b.dataset.lista === op.lista));
  $('notaAvulsos').hidden = $('letrasAvulsos').hidden = op.lista !== 'avulsos';
  $('voz').value = op.voz; $('batida').value = op.batida; $('harmonia').value = op.harmonia; $('capo').value = op.capo;
  $('harmonia').options[0].textContent = cifra ? 'Simples: F e Bm sem pestana' : 'Simples: menos trocas, F e Bm sem pestana';
  $('harmonia').options[1].textContent = cifra ? 'Completa: F e Bm com pestana' : 'Completa';
  $('dicaEstilo').textContent = mel
    ? (op.voz < 2 ? 'Soa uma oitava abaixo do escrito, na 1ª posição. ' : '') + 'O número é a casa: 0 é corda solta.'
    : est === 'acordes' && temRitmo(op.batida) ? 'As setas mostram para que lado a mão vai. O ritmo se ajusta ao compasso de cada música.'
    : est === 'acordes' ? 'A barra mostra a cifra e a casa de cada corda. × é corda que não toca.'
      : 'p = polegar, no baixo do acorde. i, m, a = indicador, médio e anelar, nas cordas Sol, Si e Mi.';
  document.querySelectorAll('.modo[data-modo]').forEach(b => b.classList.toggle('ativo', b.dataset.modo === op.modo));
  $('dicaTeclas').innerHTML = est === 'acordes'
    ? '<kbd>Espaço</kbd> ou toque em qualquer lugar da tela. O violão soa quando você acerta.'
    : `Teclas ${TECLAS.map(t => `<kbd>${t.toUpperCase()}</kbd>`).join(' ')} ou toque na pista. O violão soa quando você acerta.`;
  $('testeMic').hidden = op.modo !== 'mic';
  $('cMelodia').hidden = !mel;
  $('txtAcomp').textContent = mel ? 'Acompanha com as outras vozes' : cifra ? 'Sustenta os acordes' : 'Acompanha com as quatro vozes';
  $('vel').value = op.vel; $('velTxt').textContent = op.vel + '%';
  $('estrofes').value = op.estrofes; $('pausaEstrofe').value = op.pausaEstrofe;
  $('optIntro').checked = op.intro; $('optAcomp').checked = op.acomp; $('optMelodia').checked = op.melodia; $('optLetra').checked = op.letra; $('optClique').checked = op.clique;
  $('volume').value = op.volume;
  const resumo = [ESTILOS[est], mel ? VOZES[op.voz].toLowerCase() : 'harmonia ' + op.harmonia, { mic: 'com microfone', teclado: 'sem microfone', ouvir: 'só ouvir' }[op.modo], op.vel + '%'].join(' · ');
  document.querySelectorAll('[data-resumo]').forEach(e => { e.textContent = resumo + '.'; });
  renderLista();
}

$('estilos').addEventListener('click', e => {
  const b = e.target.closest('[data-estilo]'); if (!b) return;
  op.estilo = b.dataset.estilo; salvarOpcoes(); renderMenu();
});
$('listas').addEventListener('click', e => {
  const b = e.target.closest('[data-lista]'); if (!b) return;
  op.lista = b.dataset.lista; salvarOpcoes(); renderMenu(); $('lista').scrollTop = 0;
});
for (const id of ['voz', 'batida', 'harmonia', 'capo', 'estrofes', 'pausaEstrofe'])
  $(id).addEventListener('change', () => { op[id] = id === 'voz' ? Number($(id).value) : $(id).value; salvarOpcoes(); renderMenu(); });
document.querySelectorAll('.modo[data-modo]').forEach(b => b.addEventListener('click', () => {
  op.modo = b.dataset.modo; salvarOpcoes(); if (op.modo !== 'mic') pararTesteMic(); renderMenu();
}));
$('vel').addEventListener('input', () => { op.vel = Number($('vel').value); salvarOpcoes(); renderMenu(); });
for (const [id, k] of [['optIntro', 'intro'], ['optAcomp', 'acomp'], ['optMelodia', 'melodia'], ['optLetra', 'letra'], ['optClique', 'clique']])
  $(id).addEventListener('change', () => { op[k] = $(id).checked; salvarOpcoes(); });
$('volume').addEventListener('input', () => { op.volume = Number($('volume').value); mudarVolumeOrgao(op.volume); salvarOpcoes(); });
document.querySelectorAll('[data-ir-opcoes]').forEach(b => b.addEventListener('click', () => $('ajustes').scrollIntoView({ behavior: 'smooth' })));

// a batida escolhida para uma música; sem escolha, vale a das opções
const batidaDe = key => loja.ler('batidas', {})[key] ?? op.batida;
const chaveDaMusica = mus => mus.avulso ? mus.avulso.key : mus.cifra ? 'cifra:' + semAcento(mus.cifra.nome) : mus.h.key;

// ---------- Lista de hinos ----------
function chaveRecorde(key, cifra) {
  const est = estiloDe(cifra);
  return [key, est, est === 'melodia' ? op.voz : est === 'acordes' ? batidaDe(key) + '-' + op.harmonia : op.harmonia, op.modo === 'mic' ? 'mic' : 'teclado'].join('|');
}
const estrelasTxt = n => '★'.repeat(n) + `<i>${'★'.repeat(3 - n)}</i>`;
const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const limpo = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function renderLista() {
  const q = semAcento($('busca').value.trim());
  const recordes = loja.ler('recordes', {});
  const avulso = op.lista === 'avulsos';
  const favs = loja.ler('favoritos', {}), soFav = $('soFav').getAttribute('aria-pressed') === 'true';
  const achados = (avulso ? avulsos : hinos).filter(h => (!soFav || favs[h.key]) && (!q || semAcento(`${h.num} ${h.titulo} ${h.rotulo}`).includes(q)));
  achados.sort((a, b) => (b.num.toLowerCase() === q) - (a.num.toLowerCase() === q));      // número exato primeiro
  $('lista').innerHTML = achados.length ? achados.map(h => {
    const r = recordes[chaveRecorde(h.key, avulso)];
    return `<li tabindex="0" data-key="${h.key}"><span class="num">${h.num}</span>
      <span class="tit">${h.titulo}</span><span class="pontilhado"></span>
      <span class="meta">${avulso ? '' : h.compassos.join(' · ')}${r ? `<span class="est">${estrelasTxt(r.estrelas)}</span>` : ''}</span>
      <button class="fav${favs[h.key] ? ' sim' : ''}" data-fav="${h.key}" aria-label="${favs[h.key] ? 'Tirar dos favoritos' : 'Pôr nos favoritos'}" title="Favorito">${favs[h.key] ? '★' : '☆'}</button></li>`;
  }).join('') : `<li class="vazio">${soFav && !q ? 'Nenhum favorito ainda. Toque na estrela ao lado de um hino para guardá-lo aqui.' : 'Nenhum hino encontrado.'}</li>`;
  const n = Object.keys(favs).filter(k => avulso ? k[0] === 'a' : k[0] !== 'a').length;
  $('soFav').querySelector('span').textContent = n ? `Favoritos (${n})` : 'Favoritos';
}
$('busca').addEventListener('input', () => { renderLista(); $('lista').scrollTop = 0; });
$('soFav').addEventListener('click', () => {
  $('soFav').setAttribute('aria-pressed', String($('soFav').getAttribute('aria-pressed') !== 'true')); renderLista(); $('lista').scrollTop = 0;
});
$('lista').addEventListener('click', e => {
  const f = e.target.closest('[data-fav]');
  if (f) {
    const favs = loja.ler('favoritos', {});
    if (favs[f.dataset.fav]) delete favs[f.dataset.fav]; else favs[f.dataset.fav] = true;
    loja.gravar('favoritos', favs); renderLista(); return;
  }
  const li = e.target.closest('[data-key]'); if (!li) return;
  const avulso = avulsos.find(a => a.key === li.dataset.key);
  jogar(avulso ? { avulso, cifra: cifraDoAvulso(avulso) } : { h: hinos.find(h => h.key === li.dataset.key) });
});
$('lista').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.target.closest('[data-fav]')) e.target.closest('[data-key]')?.click(); });

// ---------- Tocar pela cifra ----------
const EXEMPLO = {
  nome: 'Borboletas (Victor & Leo)', bpm: 70, capo: 2, compasso: '4/4', duracao: 0.5,
  texto: 'Introdução: Am C Am G C Am F G\nEstrofe: Am C G Am Am C G Am Dm F C G Dm F G Am\nRefrão: F C G Am F C G Am',
};
const cf = Object.assign({}, EXEMPLO, loja.ler('cifra', {}));
const CAMPOS_CIFRA = { cfNome: 'nome', cfBpm: 'bpm', cfCapo: 'capo', cfCompasso: 'compasso', cfDuracao: 'duracao', cfTexto: 'texto' };
function renderCifra() {
  for (const [id, k] of Object.entries(CAMPOS_CIFRA)) $(id).value = cf[k];
  lerCampoCifra();
}
function lerCampoCifra() {
  const { acordes, ignoradas } = lerCifra(cf.texto);
  const dif = [...new Set(acordes.map(a => a.nome))];
  const trocados = [...new Set(acordes.filter(a => a.escrito.replace('#', '♯').replace(/^([A-G])b/, '$1♭') !== a.nome).map(a => `${a.escrito} → ${a.nome}`))];
  $('cfLido').textContent = !acordes.length ? 'Nenhum acorde encontrado ainda.'
    : `${acordes.length} acordes lidos: ${dif.join(', ')}.` + (trocados.length ? ` Simplificados: ${trocados.join(', ')}.` : '') +
      (ignoradas ? ` ${ignoradas === 1 ? '1 linha ignorada' : ignoradas + ' linhas ignoradas'} (letra).` : '');
  $('cfJogar').disabled = !acordes.length;
  return acordes;
}
for (const [id, k] of Object.entries(CAMPOS_CIFRA)) $(id).addEventListener('input', () => {
  cf[k] = k === 'bpm' || k === 'capo' || k === 'duracao' ? Number($(id).value) : $(id).value;
  loja.gravar('cifra', cf); lerCampoCifra();
});
$('cfExemplo').addEventListener('click', () => { Object.assign(cf, EXEMPLO); loja.gravar('cifra', cf); renderCifra(); });
$('cfJogar').addEventListener('click', () => {
  cf.bpm = Math.max(30, Math.min(240, Number(cf.bpm) || 70)); $('cfBpm').value = cf.bpm;
  const acordes = lerCampoCifra();
  if (acordes.length) jogar({ cifra: { ...cf, nome: cf.nome.trim() || 'Sem nome', acordes } });
});

// ---------- Teste do microfone (no menu) ----------
// posição do volume numa escala em decibéis (de -70 dB a -10 dB), para a barra do medidor
const posNivel = v => Math.max(0, Math.min(100, (20 * Math.log10(Math.max(v, 1e-6)) + 70) / 60 * 100));
const SEM_MIC = 'Não foi possível usar o microfone. Permita o acesso no navegador e tente de novo.';
let testeMic = false;
$('bTesteMic').addEventListener('click', async () => {
  if (testeMic) { pararTesteMic(); return; }
  if (!await ligarMicrofone()) { $('micLeitura').textContent = SEM_MIC; return; }
  testeMic = true; $('bTesteMic').textContent = 'Parar teste'; $('micMedidor').hidden = false;
  const passo = () => {
    if (!testeMic) return;
    const d = lerAltura();
    $('micNivel').style.width = posNivel(mic.nivel) + '%';
    $('micNivel').classList.toggle('ok', mic.nivel >= mic.limiar);
    $('micLimiar').style.left = posNivel(mic.limiar) + '%';
    if (d) {
      const c = Math.round((d.midi - Math.round(d.midi)) * 100);
      $('micLeitura').innerHTML = `Ouvindo: <b>${nomeMidi(d.midi)}</b> ${Math.abs(c) <= 10 ? '✓ afinado' : c > 0 ? `${c}¢ alto` : `${-c}¢ baixo`}`;
    }
    requestAnimationFrame(passo);
  };
  $('micLeitura').textContent = 'Toque uma corda…';
  passo();
});
function pararTesteMic() {
  if (!testeMic) return;
  testeMic = false; desligarMicrofone(); $('micMedidor').hidden = true;
  $('bTesteMic').textContent = 'Testar microfone';
  $('micLeitura').textContent = 'Use fone de ouvido, para o microfone ouvir só você.';
}

// ---------- Telas ----------
function mostrarTela(qual) {
  $('menu').hidden = qual !== 'menu';
  $('jogo').hidden = qual === 'menu';
  if (qual === 'menu') { $('pausa').hidden = $('resultado').hidden = $('preparo').hidden = true; renderLista(); }
}

// ---------- Preparação ----------
let J = null;          // partida atual
let musica = null;     // { h } (hino) ou { cifra }
let pedido = 0;

async function jogar(mus) {
  obterAudio();        // precisa acontecer no clique, para o navegador liberar o som
  pararTesteMic();
  const meu = ++pedido;
  J = null; musica = mus;
  mostrarTela('jogo');
  $('preparo').hidden = $('pausa').hidden = $('resultado').hidden = true;
  $('tela').getContext('2d').clearRect(0, 0, $('tela').width, $('tela').height);
  $('hTitulo').textContent = mus.h ? `${mus.h.num} · ${mus.h.titulo}` : (mus.avulso ? mus.avulso.num + ' · ' : '') + mus.cifra.nome; $('hSub').textContent = '';
  $('hPontos').textContent = '0'; $('hCombo').textContent = ''; $('barra').style.width = 0;
  avisar(mus.h ? 'Carregando partitura…' : '', '');
  try {
    if (mus.h) Object.assign(mus, await buscarPartitura(mus.h));
    if (meu !== pedido) return;
    if (estiloDe(!!mus.cifra) === 'melodia') await iniciar();
    else mostrarPreparo();
  } catch (err) {
    console.error(err);
    if (meu !== pedido) return;
    avisar('Não foi possível carregar este hino', 'Verifique a internet e tente de novo. Toque em Pausa para voltar.');
    J = null;
  }
}

// modo: 'mic', 'teclado' ou 'ouvir' (o site toca o violão sozinho)
async function iniciar(modo = op.modo) {
  const meu = pedido;
  if (modo === 'mic' && !await ligarMicrofone()) {
    if (meu === pedido) { $('preparo').hidden = true; avisar('Sem acesso ao microfone', 'Permita no navegador ou jogue sem microfone. Toque em Pausa para voltar.'); J = null; }
    return;
  }
  if (meu !== pedido) { desligarMicrofone(); return; }
  $('preparo').hidden = true;
  J = preparar(musica, modo);
  comecar();
}

const harmoniaDo = (mus, nivel) => mus.harmonia[nivel] = mus.harmonia[nivel] || analisarHarmonia(mus.part, nivel);

// acordes que a pessoa trocou: por música, a posição do acorde e o que deve soar ali ({ 12: [raiz, tipo] })
const chaveTrocas = mus => mus.avulso ? mus.avulso.key : `${mus.h.key}|${op.harmonia}`;
function comTrocas(mus, acordes) {
  const t = loja.ler('trocas', {})[chaveTrocas(mus)] || {};
  return acordes.map((a, idx) => t[idx] ? { ...a, raiz: t[idx][0], tipo: t[idx][1], trocado: true, idx } : { ...a, idx });
}

// os acordes da música, já com o desenho, o nome e o capotraste
function acordesDaMusica(mus) {
  const facil = op.harmonia === 'simples';
  if (mus.avulso) {                       // o tom que soa é o da cifra; o capotraste muda os desenhos
    const c = mus.cifra, soa = comTrocas(mus, c.acordes.map(a => ({ ...a, raiz: mod12(a.raiz + c.capo) })));
    const fixo = loja.ler('capos', {})[mus.avulso.key] ?? op.capo, auto = melhorCapo(soa, facil), capo = fixo === 'auto' ? auto : Number(fixo);
    const tom = tomDosAcordes(soa.map(a => ({ ...a, raiz: mod12(a.raiz - capo) })));
    return { capo, auto, fixo, blocos: soa.map(a => ({ forma: formaDe(a.raiz - capo, a.tipo, facil), secao: a.secao, meios: a.meios, idx: a.idx, trocado: a.trocado,
      nome: capo === c.capo && !a.trocado ? a.nome : nomeAcorde(a.raiz - capo, a.tipo, tom) })) };
  }
  if (mus.cifra) {
    const capo = mus.cifra.capo;
    return { capo, blocos: mus.cifra.acordes.map(a => ({ forma: formaDe(a.raiz, a.tipo, facil), nome: a.nome, secao: a.secao, letra: a.letra })) };
  }
  const harm = harmoniaDo(mus, op.harmonia), fixo = loja.ler('capos', {})[mus.h.key] ?? op.capo;
  const acordes = comTrocas(mus, harm.acordes);
  const auto = melhorCapo(acordes, facil), capo = fixo === 'auto' ? auto : Number(fixo);
  return { capo, auto, fixo, harm, blocos: acordes.map(a => ({
    t: a.t, dur: a.dur, idx: a.idx, trocado: a.trocado, forma: formaDe(a.raiz - capo, a.tipo, facil), nome: nomeAcorde(a.raiz - capo, a.tipo, tomDosDesenhos(a.tom, capo)),
  })) };
}

// colcheias; em semínimas quando a colcheia seria rápida demais
const passoDedilhado = (ts, tpm100) => ts[1] === 8 || 240 * 60 / tpm100 >= 0.28 ? 240 : 480;

// transforma os acordes em notas do jogo: batidas ou dedilhado. medidas: [{ t, fim, ts, pos0 }]
function notasDosAcordes(blocos, medidas, est, capo, tpm100, qual) {
  const out = [];
  let k = 0;
  blocos.forEach((b, ib) => {
    const fim = b.t + b.dur, midis = notasDaForma(b.forma, capo);
    const batida = (t, dur, mais) => out.push({ t, dur, acorde: b, midis, ...mais });
    let novo = true;
    if (est === 'acordes' && qual === 'acorde') { batida(b.t, b.dur); return; }
    while (k < medidas.length && medidas[k].fim <= b.t + 1) k++;
    for (let q = k; q < medidas.length && medidas[q].t < fim - 1; q++) {
      const M = medidas[q], ini = Math.max(b.t, M.t), ate = Math.min(fim, M.fim);
      if (ate - ini < 20) continue;
      if (est === 'acordes' && temRitmo(qual)) {
        for (const x of batidasDoRitmo(M, ini, ate, tpm100, novo, qual)) { batida(x.t, fim - x.t, { sentido: x.sentido, forte: x.forte, repete: !novo }); novo = false; }
      } else if (est === 'acordes') {
        const pulso = pulsoDe(M.ts), ts = [ini];
        for (let t = M.t + (pulso - M.pos0 % pulso) % pulso; t < ate - 5; t += pulso) if (t > ini + 5) ts.push(t);
        ts.forEach((t, i) => batida(t, (ts[i + 1] ?? ate) - t));
      } else {
        const passo = passoDedilhado(M.ts, tpm100), n = Math.max(1, Math.round((ate - ini) / passo)), pad = padraoDedilhado(n, M.ts);
        for (let i = 0; i < n; i++) {
          const dedo = pad[i], corda = dedo === 'p' ? b.forma.baixo : CORDA_DEDO[dedo], t = ini + i * passo;
          if (t >= ate - 5) break;
          out.push({ t, dur: Math.min(passo, ate - t), corda, casa: b.forma.casas[corda], m: midis[corda], dedo, acorde: b });
        }
      }
    }
  });
  // no ritmo, cada batida dura até a próxima; os baixos seguem soando enquanto a mão sobe
  if (est === 'acordes' && temRitmo(qual)) {
    let prox = null, desce = null;
    for (let i = out.length - 1; i >= 0; i--) {
      const n = out[i];
      n.durBaixo = desce?.acorde === n.acorde ? desce.t - n.t : n.dur;
      if (prox?.acorde === n.acorde) n.dur = prox.t - n.t;
      prox = n; if (n.sentido === 'D') desce = n;
    }
  }
  return out;
}

function preparar(mus, modo = op.modo) {
  const cifra = mus.cifra, est = estiloDe(!!cifra);
  const base = { mus, est, modo, chave: chaveRecorde(chaveDaMusica(mus), !!cifra), batida: batidaDe(chaveDaMusica(mus)), quadroId: 0, blocos: [], capo: 0 };
  return cifra ? prepararCifra(base, cifra) : prepararHino(base, mus.h, mus.part);
}

function prepararHino(base, h, part) {
  const { est } = base, voz = op.voz;
  const fig = figuraReal(h), tempo = VALOR[fig] * 240;
  const tpm100 = (h.min + h.max) / 2 * tempo, tpm = tpm100 * op.vel / 100;     // ticks por minuto
  const estrofe2 = part.seq.find(s => s.estrofe > 1);
  const tFim = op.estrofes === '1' && estrofe2 ? estrofe2.inicio : part.total;
  const seq = part.seq.filter(s => s.inicio < tFim);

  // pausa entre as estrofes: tudo o que vem depois de cada nova estrofe é empurrado no tempo do jogo
  const pausas = [];
  seq.forEach((s, k) => {
    if (!k || s.estrofe === seq[k - 1].estrofe) return;
    const P = op.pausaEstrofe === 'compasso' ? nominal(part.medidas[s.m].ts) : Number(op.pausaEstrofe) * tempo;
    if (P > 0) pausas.push({ t: s.inicio, P, estrofe: s.estrofe });
  });
  const noJogo = t => { let d = 0; for (const p of pausas) { if (t >= p.t - 1) d += p.P; else break; } return t + d; };
  for (const p of pausas) { p.fim = noJogo(p.t); p.ini = p.fim - p.P; }

  let notas;
  if (est === 'melodia') {
    // notas da voz escolhida (num acorde da mesma voz, a de cima para soprano/tenor e a de baixo para contralto/baixo)
    const porT = new Map();
    for (const n of part.notas) {
      if (!n.partes?.includes(voz) || n.t >= tFim) continue;
      const ant = porT.get(n.t);
      if (!ant || (voz % 2 === 0 ? n.som > ant.som : n.som < ant.som)) porT.set(n.t, n);
    }
    const brutas = [...porT.values()].sort((a, b) => a.t - b.t);
    notas = brutas.map((n, i) => {
      const prox = brutas[i + 1]?.t ?? Infinity;
      return { t: noJogo(n.t), dur: Math.max(60, Math.min(n.dur, prox - n.t, tFim - n.t)), nome: nomePorTpc(n.tpc), ...casaDaNota(n.som + DESLOC_VOZ[voz]) };
    });
  } else {
    const A = acordesDaMusica(base.mus);
    base.capo = A.capo;
    const blocos = A.blocos.filter(b => b.t < tFim).map(b => ({ ...b, dur: Math.min(b.dur, tFim - b.t) }));
    const medidas = seq.map(s => ({ t: s.inicio, fim: s.inicio + part.medidas[s.m].len, ts: part.medidas[s.m].ts, pos0: s.pos0 }));
    notas = notasDosAcordes(blocos, medidas, est, A.capo, tpm100, base.batida);
    for (const n of notas) n.t = noJogo(n.t);
    for (const b of blocos) b.t = noJogo(b.t);
    base.blocos = blocos;
  }

  // órgão: introdução (todas as vozes, até o sinal *) e acompanhamento
  const M0 = part.medidas[seq[0].m];
  const intro = op.intro && part.fimIntro > 0;
  const L = intro ? part.fimIntro + tempo : nominal(M0.ts) + seq[0].pos0;
  const eventos = [];
  if (intro) for (const n of part.notas) {
    if (n.t >= part.fimIntro) continue;
    let dur = Math.min(n.dur, part.fimIntro - n.t);
    if (n.t + n.dur >= part.fimIntro) dur = Math.min(dur * 1.6, dur + tempo * 0.8);
    eventos.push({ g: n.t - L, dur, som: n.som, vol: 0.045 });
  } else {
    // sem introdução: um compasso de contagem
    for (let k = 0; -L + k * tempo < -1; k++) eventos.push({ g: -L + k * tempo, clique: true, forte: (k * tempo) % nominal(M0.ts) === 0 });
  }
  const comVoz = est === 'melodia', melodiaNoOrgao = comVoz && op.melodia && base.modo === 'teclado';
  if (op.clique && base.modo !== 'mic') for (const s of seq) {
    const M = part.medidas[s.m], nom = nominal(M.ts), pulso = pulsoDe(M.ts);
    for (let p = Math.ceil(s.pos0 / pulso - 0.001) * pulso; p < s.pos0 + M.len - 5; p += pulso) eventos.push({ g: noJogo(s.inicio) + p - s.pos0, clique: true, forte: p % nom === 0 });
  }
  if (op.acomp || melodiaNoOrgao) for (const n of part.notas) {
    if (n.t >= tFim) continue;
    const minha = comVoz && n.partes?.includes(voz);
    if (minha ? !melodiaNoOrgao : !op.acomp) continue;
    eventos.push({ g: noJogo(n.t), dur: Math.min(n.dur, tFim - n.t), som: n.som, vol: minha ? 0.06 : 0.035 });
  }
  eventos.sort((a, b) => a.g - b.g);

  const nEst = seq.reduce((a, s) => Math.max(a, s.estrofe), 1);
  const trechos = part.estrofes > 1 ? [{ t: 0, txt: `${seq[0].estrofe}ª estrofe` }, ...pausas.map(p => ({ t: p.ini, txt: `${p.estrofe}ª estrofe` }))] : [];
  if (nEst > 1 && !pausas.length) seq.forEach((s, k) => { if (k && s.estrofe !== seq[k - 1].estrofe) trechos.push({ t: s.inicio, txt: `${s.estrofe}ª estrofe` }); });
  const letra = versosDaLetra(silabasDaPartitura(part).filter(s => s.t < tFim).map(s => ({ ...s, t: noJogo(s.t) })));
  return { ...base, letra, tpm, tpm100, tempo, tFim: noJogo(tFim), pausas, L, intro, notas, eventos, barras: seq.map(s => noJogo(s.inicio)), trechos,
    sub: est === 'melodia' ? VOZES[voz] : null, nEst };
}

function prepararCifra(base, c) {
  const ts = c.compasso.split('/').map(Number), tempo = pulsoDe(ts), nom = nominal(ts);
  const tpm100 = c.bpm * tempo, tpm = tpm100 * op.vel / 100, durA = nom * c.duracao;
  const A = acordesDaMusica(base.mus);
  // nos avulsos cada acorde tem a sua duração, em meios compassos (no 3/4, em compassos: metade não cai no tempo)
  const meio = ts[0] === 3 && ts[1] === 4 ? nom : nom / 2;
  let tFim = 0;
  const blocos = A.blocos.map(b => { const t = tFim, dur = b.meios ? b.meios * meio : durA; tFim += dur; return { ...b, t, dur }; });
  const sobra = Math.ceil(tFim / nom - 0.001) * nom - tFim;      // o último acorde completa o compasso
  if (sobra > 1) { blocos[blocos.length - 1].dur += sobra; tFim += sobra; }
  const medidas = [];
  for (let t = 0; t < tFim - 1; t += nom) medidas.push({ t, fim: t + nom, ts, pos0: 0 });
  const notas = notasDosAcordes(blocos, medidas, base.est, A.capo, tpm100, base.batida);
  const eventos = [];
  for (let k = 0; k * tempo < nom - 1; k++) eventos.push({ g: -nom + k * tempo, clique: true, forte: k === 0 });
  if (op.clique && base.modo !== 'mic') for (let k = 0; k * tempo < tFim - 5; k++) eventos.push({ g: k * tempo, clique: true, forte: (k * tempo) % nom === 0 });
  if (op.acomp) for (const b of blocos) for (const x of TONS_TIPO[b.forma.tipo]) {
    const m = 55 + mod12(b.forma.raiz + A.capo + x - 55);         // o acorde inteiro perto do dó central
    eventos.push({ g: b.t, dur: b.dur, som: m, vol: 0.03 });
  }
  eventos.sort((a, b) => a.g - b.g);
  const trechos = [];
  blocos.forEach((b, i) => { if (b.secao && b.secao !== blocos[i - 1]?.secao) trechos.push({ t: b.t, txt: b.secao }); });
  // letra colada junto com a cifra: a linha entra com os acordes escritos em cima dela
  const letra = base.mus.avulso ? versosDoAvulso(base.mus.avulso, blocos, tFim) : blocos.filter(b => b.letra).map(b => ({ t: b.t, silabas: [{ t: null, txt: b.letra, fim: true }] }));
  return { ...base, letra, capo: A.capo, blocos, tpm, tpm100, tempo, tFim, pausas: [], L: nom, intro: false, notas, eventos, barras: medidas.map(m => m.t), trechos, sub: null, nEst: 1 };
}

// ---------- Tela dos acordes ----------
// o compasso que mais aparece na música
function compassoDaMusica(mus) {
  if (mus.cifra) return mus.cifra.compasso.split('/').map(Number);
  const n = {};
  for (const s of mus.part.seq) { const k = mus.part.medidas[s.m].ts.join('/'); n[k] = (n[k] || 0) + 1; }
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0].split('/').map(Number);
}
function mostrarPreparo(noTopo = true) {
  silenciar(); avisar('', '');
  const mus = musica, A = acordesDaMusica(mus), est = estiloDe(!!mus.cifra), batida = batidaDe(chaveDaMusica(mus));
  $('pvTipo').textContent = (mus.h || mus.avulso || { rotulo: 'Pela cifra' }).rotulo + ' · ' + ESTILOS[est];
  $('pvTitulo').textContent = mus.h ? mus.h.titulo : mus.cifra.nome;
  const capoTxt = A.capo ? `capotraste na <strong>${A.capo}ª casa</strong>` : '<strong>sem capotraste</strong>';
  if (mus.avulso) {
    const c = mus.cifra;
    $('pvTom').innerHTML = capoTxt[0].toUpperCase() + capoTxt.slice(1).replace('<strong>sem', '<strong>Sem') + (A.capo === c.capo ? ', com os acordes escritos na cifra.'
      : `. A cifra foi escrita ${c.capo ? `com capotraste na ${c.capo}ª casa` : 'sem capotraste'}; o som é o mesmo, só mudam os desenhos.`);
    $('pvRitmo').textContent = mus.avulso.bpm ? 'Andamento e compasso medidos numa gravação. Mude se vocês cantam diferente.' : 'Ritmo estimado: ajuste as batidas e o compasso até ficar como você conhece.';
    $('pvBpm').value = c.bpm; $('pvCompasso').value = c.compasso;
  } else if (mus.h) {
    const tom = nomeTom(A.harm.tom, A.harm.menor), des = nomeTom(tomDosDesenhos(A.harm.tom, A.capo), A.harm.menor);
    $('pvTom').innerHTML = `Soa em ${tom}, ${capoTxt}` + (A.capo ? `, com os desenhos de ${des}.` : '.');
  } else {
    $('pvTom').innerHTML = capoTxt[0].toUpperCase() + capoTxt.slice(1).replace('<strong>sem', '<strong>Sem') + `, ${mus.cifra.compasso}, ${mus.cifra.bpm} batidas por minuto` + (op.vel < 100 ? ` a ${op.vel}%.` : '.');
  }
  if (!mus.cifra || mus.avulso) {
    $('pvCapo').innerHTML = opcoesCapo().replace('Automático (menos pestanas)', `Auto (${A.auto ? A.auto + 'ª casa' : 'sem capo'})`);
    $('pvCapo').value = A.fixo;
    if (!$('pvCapo').value) $('pvCapo').value = 'auto';
  }
  $('pvCapo').closest('label').hidden = !mus.h && !mus.avulso;
  document.querySelectorAll('.so-avulso').forEach(e => { e.hidden = !mus.avulso; });
  $('pvHarmonia').value = op.harmonia;
  $('pvCampoBatida').hidden = est !== 'acordes'; $('pvBatida').value = batida;
  $('pvRitmoBox').hidden = est !== 'acordes' || !temRitmo(batida);
  if (!$('pvRitmoBox').hidden) {
    const ts = compassoDaMusica(mus), minha = batida === 'minha';
    pintarRitmo($('pvSetas'), desenhoDoRitmo(ts, batida), ts, minha);
    $('pvSoBatida').textContent = 'Ouvir a batida';
    $('pvSetasTxt').textContent = `Compasso ${ts.join('/')}. ` + (minha ? 'Toque em cada posição para trocar: para baixo, para cima ou sem tocar.' : 'Para baixo, todas as cordas. Para cima, só as mais finas.');
  }
  const usos = new Map();
  const estrofe2 = mus.h && op.estrofes === '1' && mus.part.seq.find(s => s.estrofe > 1);
  for (const b of A.blocos) { if (estrofe2 && b.t >= estrofe2.inicio) break; const u = usos.get(b.nome) || { b, n: 0 }; u.n++; usos.set(b.nome, u); }
  $('pvAcordes').innerHTML = '';
  for (const { b, n } of usos.values()) {
    const bt = document.createElement('button'), c = document.createElement('canvas'), leg = document.createElement('small');
    bt.setAttribute('aria-label', 'Ouvir ' + b.nome);
    leg.textContent = n === 1 ? '1 vez' : n + ' vezes';
    bt.append(c, leg);
    bt.addEventListener('click', () => {
      silenciar(); tocarBatida(notasDaForma(b.forma, A.capo));
      bt.classList.add('soando'); setTimeout(() => bt.classList.remove('soando'), 500);
    });
    $('pvAcordes').append(bt);
    pintarDiagrama(c, b.forma, b.nome, TEMA_PAPEL, 104, 142);
  }
  $('preparo').hidden = false; if (noTopo) $('preparo').scrollTop = 0;
}
function pintarDiagrama(c, forma, nome, tema, w, h) {
  const dpr = devicePixelRatio || 1;
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  desenharAcorde(ctx, forma, 0, 0, w, h, tema, nome);
}
$('pvCapo').addEventListener('change', () => {
  const capos = loja.ler('capos', {}), v = $('pvCapo').value, { key } = musica.h || musica.avulso;
  capos[key] = v === 'auto' ? 'auto' : Number(v);
  if (String(capos[key]) === String(op.capo)) delete capos[key];
  loja.gravar('capos', capos); mostrarPreparo();
});
for (const [id, k] of [['pvBpm', 'bpm'], ['pvCompasso', 'compasso']]) $(id).addEventListener('change', () => {
  const v = k === 'bpm' ? Math.max(30, Math.min(240, Math.round(Number($(id).value)) || 70)) : $(id).value;
  const todos = loja.ler('avulsos', {}); $(id).value = musica.cifra[k] = v;
  todos[musica.avulso.key] = { bpm: musica.cifra.bpm, compasso: musica.cifra.compasso }; loja.gravar('avulsos', todos); mostrarPreparo(false);
});
$('pvBatida').innerHTML = $('batida').innerHTML;
$('pvBatida').addEventListener('change', () => {
  const todas = loja.ler('batidas', {}), k = chaveDaMusica(musica), v = $('pvBatida').value;
  if (v === op.batida) delete todas[k]; else todas[k] = v;
  loja.gravar('batidas', todas); mostrarPreparo(false);
});
$('pvSoBatida').addEventListener('click', () => {
  if ($('pvSoBatida').textContent === 'Parar') { silenciar(); return; }
  const ts = compassoDaMusica(musica), A = acordesDaMusica(musica), h = musica.h;
  const tpm = (musica.cifra ? musica.cifra.bpm * pulsoDe(ts) : (h.min + h.max) / 2 * VALOR[figuraReal(h)] * 240) * op.vel / 100;
  tocarDesenho($('pvSetas'), desenhoDoRitmo(ts, batidaDe(chaveDaMusica(musica))), ts, tpm, notasDaForma(A.blocos[0].forma, A.capo), { voltas: 4, aoFim: () => { $('pvSoBatida').textContent = 'Ouvir a batida'; } });
  $('pvSoBatida').textContent = 'Parar';
});
$('pvSetas').addEventListener('click', e => {
  const b = e.target.closest('[data-i]'); if (!b) return;
  const i = Number(b.dataset.i);
  mudarMinhaBatida(compassoDaMusica(musica), i); mostrarPreparo(false); $('pvSetas').children[i].focus();
});
$('pvHarmonia').addEventListener('change', () => { op.harmonia = $('pvHarmonia').value; salvarOpcoes(); mostrarPreparo(); });
$('pvComecar').addEventListener('click', () => iniciar());
$('pvOuvir').addEventListener('click', () => iniciar('ouvir'));
$('pvVoltar').addEventListener('click', sair);

function comecar(desde = null) {
  // menor distância entre duas batidas do ritmo, em segundos (null: sem ritmo)
  J.menorVao = null;
  for (let i = 1; i < J.notas.length; i++) if (J.notas[i].sentido) { const v = (J.notas[i].t - J.notas[i - 1].t) * 60 / J.tpm; if (v > 0.1) J.menorVao = Math.min(J.menorVao ?? 9, v); }
  Object.assign(J, {
    gBase: -J.L, t0: audio.currentTime + 0.25, pausado: false, fim: false,
    pEvento: 0, pSom: 0, iPend: 0, pontos: 0, combo: 0, maxCombo: 0, cont: { perfeito: 0, bom: 0, erro: 0 },
    efeitos: [], aceso: [0, 0, 0, 0, 0, 0], toques: [], ouvido: null, outros: 0,
  });
  mic.leve = J.notas.some(n => n.sentido);
  J.parcial = desde !== null;
  if (J.parcial) {                          // começa no meio: o que ficou para trás não conta
    J.gBase = desde - J.tempo * 2;
    J.pEvento = J.eventos.findIndex(e => e.g >= J.gBase); if (J.pEvento < 0) J.pEvento = J.eventos.length;
  }
  for (const n of J.notas) n.estado = J.parcial && n.t < desde - 1 ? 'tocada' : null;
  if (J.parcial) J.pSom = J.iPend = Math.max(0, J.notas.findIndex(n => !n.estado));
  silenciar();
  document.activeElement?.blur();
  $('pausa').hidden = $('resultado').hidden = $('preparo').hidden = $('trecho').hidden = $('troca').hidden = true;
  $('bVerAcordes').hidden = J.est === 'melodia' || !!J.loop;
  $('bTrocar').hidden = J.est === 'melodia' || !(musica.h || musica.avulso);
  $('bTrecho').textContent = J.loop ? 'Mudar o trecho' : 'Repetir um trecho';
  $('bInteira').hidden = !J.loop;
  $('hSub').textContent = J.loop ? [`Compassos ${J.loop.i0 + 1} a ${J.loop.i1 + 1}`, J.loop.vel + '%', `${J.loop.n}ª vez`].join(' · ') : [J.modo === 'ouvir' && 'Só ouvir', ESTILOS[J.est], J.sub, J.est !== 'melodia' && (J.capo ? `capo ${J.capo}ª` : 'sem capo'), op.vel < 100 && op.vel + '%', J.nEst > 1 && `${J.nEst} estrofes`].filter(Boolean).join(' · ');
  // deixa prontas as cordas que vão soar, para não engasgar no meio
  if (J.modo !== 'mic') for (const m of new Set(J.notas.flatMap(n => n.midis || [n.m]))) if (m !== null) bufferCorda(m);
  J.t0 = audio.currentTime + 0.25;
  const id = ++J.quadroId;
  requestAnimationFrame(() => quadro(J, id));
}

// relógio do jogo, em ticks (480 = semínima), puxado pelo relógio do áudio
const tickAgora = () => J.gBase + (audio.currentTime - J.t0) * J.tpm / 60;
const seg = ticks => ticks * 60 / J.tpm;
const ticks = s => s * J.tpm / 60;

// ---------- Laço principal ----------
function quadro(partida, id) {
  if (J !== partida || J.fim || J.quadroId !== id) return;
  requestAnimationFrame(() => quadro(partida, id));
  if (J.pausado) { desenhar(J.gPausa); return; }
  passoDoJogo();
}
function passoDoJogo() {
  const g = tickAgora();
  agendar(g);
  const gv = g - ticks(latenciaSaida());     // o que se ouve e se vê agora
  if (J.modo === 'mic') julgarMicrofone(gv);
  if (J.modo === 'ouvir') mostrarTocadas(gv);
  varrerPerdidas(gv);
  desenhar(gv);
  atualizarHud(gv);
  if (gv > J.tFim + J.tempo && J.iPend >= J.notas.length) terminar();
}

function agendar(g) {
  const adiante = g + ticks(0.35);
  while (J.pEvento < J.eventos.length && J.eventos[J.pEvento].g < adiante) {
    const e = J.eventos[J.pEvento++];
    if (e.g < g - ticks(0.05)) continue;
    const quando = J.t0 + seg(e.g - J.gBase);
    if (e.clique) somClique(e.forte, quando);
    else tocarOrgao(e.som, quando, seg(e.dur) * 0.97, e.vol);
  }
  // só ouvir: o violão também é agendado antes, para sair exatamente no tempo
  if (J.modo === 'ouvir') while (J.pSom < J.notas.length && J.notas[J.pSom].t < adiante) {
    const n = J.notas[J.pSom++];
    if (n.t >= g - ticks(0.05)) soarNota(n, J.t0 + seg(n.t - J.gBase), seg(n.dur));
  }
}
function mostrarTocadas(gv) {
  for (let i = J.iPend; i < J.notas.length && J.notas[i].t <= gv; i++) {
    const n = J.notas[i];
    if (!n.estado) { n.estado = 'tocada'; acender(n.midis ? null : n.corda); }
  }
}
function soarNota(n, quando, dur) {
  if (n.sentido) tocarRitmo(n.midis, quando, n.sentido === 'D', n.forte, Math.max(0.12, dur), Math.max(0.12, dur + seg(n.durBaixo - n.dur)));
  else if (n.midis) tocarBatida(n.midis, quando, Math.max(0.3, dur));
  else tocarViolao(n.m, quando, Math.max(0.2, dur) + (n.dedo ? 0.5 : 0), 0.5);
}

// ---------- Julgamento ----------
const JANELA_TECLA = 0.13, PERFEITO_TECLA = 0.06;
const JANELA_MIC = 0.17, PERFEITO_MIC = 0.085, ATRASO_MIC = 0.03, ANALISE_MIC = 0.3;

const candidatas = (g, janela, serve = () => true) => {
  const out = [];
  for (let i = J.iPend; i < J.notas.length; i++) {
    const n = J.notas[i];
    if (n.t > g + janela) break;
    if (!n.estado && Math.abs(n.t - g) <= janela && serve(n)) out.push(n);
  }
  return out.sort((a, b) => Math.abs(a.t - g) - Math.abs(b.t - g));
};

function apertar(corda) {
  if (!J || J.pausado || J.fim || J.modo !== 'teclado') return;
  const batida = J.est === 'acordes';
  acender(batida ? null : corda);
  const g = tickAgora() - ticks(latenciaSaida());
  const [n] = candidatas(g, ticks(JANELA_TECLA), n => batida || n.corda === corda);
  if (n) acertou(n, seg(Math.abs(n.t - g)), g);
  else if (g > -ticks(0.2)) efeito(batida ? null : corda, 'fora do tempo', '#a08d78');
}
function acender(corda) { const t = performance.now(); if (corda === null) J.aceso.fill(t); else J.aceso[corda] = t; }

// Cada toque da corda vale para uma nota só: nota repetida exige um toque novo.
function julgarMicrofone(gv) {
  for (const T of escutarToques()) { T.g = tickNoTempo(T.t); J.toques.push(T); }
  const batida = J.est === 'acordes', janela = ticks(JANELA_MIC);
  J.toques = J.toques.filter(T => {
    const cs = candidatas(T.g, janela);
    let decidido = false;
    if (batida) {
      const o = acordeOuvido(T);
      if (!o) return true;
      decidido = true;
      J.ouvido = nomeAcorde(o.raiz - J.capo, o.tipo, 0);
      const n = cs.find(n => toqueTemAcorde(T, n.midis, mod12(n.acorde.forma.raiz + J.capo), n.acorde.forma.tipo));
      if (n) { acender(null); acertou(n, seg(Math.abs(n.t - T.g)), gv); return false; }
    } else {
      for (const tam of [4096, 8192]) {
        const N = notasDoToque(T, tam);
        if (!N) return true;
        const n = cs.find(n => !n.estado && toqueTemNota(T, n.m, tam));
        if (n) { J.ouvido = nomeMidi(n.m); acender(n.corda); acertou(n, seg(Math.abs(n.t - T.g)), gv); return false; }
        if (tam === 8192) { decidido = true; J.ouvido = N.maior > 0.02 ? nomeMidi(N.qual) : null; }
      }
    }
    if (decidido && cs.length && J.ouvido) J.outros++;
    if (decidido && cs.length && J.ouvido) efeito(batida ? null : cs[0].corda, 'ouvi ' + J.ouvido, '#a08d78');
    return !decidido;
  });
}
const tickNoTempo = t => J.gBase + (t - J.t0) * J.tpm / 60 - ticks(latenciaSaida() + ATRASO_MIC);

function varrerPerdidas(gv) {
  const limite = ticks(J.modo === 'mic' ? JANELA_MIC + ATRASO_MIC + ANALISE_MIC : JANELA_TECLA);
  for (let i = J.iPend; i < J.notas.length; i++) {
    const n = J.notas[i];
    if (n.t > gv) break;
    if (!n.estado && gv > n.t + limite) errou(n);
  }
  while (J.iPend < J.notas.length && J.notas[J.iPend].estado) J.iPend++;
}

function acertou(n, erroSeg, g) {
  const mic = J.modo === 'mic';
  const perfeito = erroSeg <= (mic ? PERFEITO_MIC : PERFEITO_TECLA);
  n.estado = perfeito ? 'perfeito' : 'bom';
  J.cont[n.estado]++;
  J.combo++; J.maxCombo = Math.max(J.maxCombo, J.combo);
  J.pontos += (perfeito ? 100 : 60) * multiplicador();
  efeito(n.midis ? null : n.corda, perfeito ? 'Perfeito!' : 'Bom', perfeito ? '#f1d58a' : '#e8dfcc');
  if (mic) return;
  soarNota(n, null, seg(n.t + n.dur - g));
}

function errou(n) {
  n.estado = 'erro';
  J.cont.erro++; J.combo = 0;
  efeito(n.midis ? null : n.corda, 'errou', '#d97a66');
}

const multiplicador = () => Math.min(4, 1 + Math.floor(J.combo / 10));
function efeito(corda, texto, cor) {
  J.efeitos = J.efeitos.filter(e => e.corda !== corda);
  J.efeitos.push({ corda, texto, cor, t: performance.now() });
}

// ---------- Entrada ----------
addEventListener('keydown', e => {
  if ($('jogo').hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$('preparo').hidden) { if (e.key === 'Escape') sair(); return; }
  if (!$('resultado').hidden) { if (e.key === 'Escape') sair(); return; }
  if (!$('trecho').hidden || !$('troca').hidden) { if (e.key === 'Escape') voltarAPausa(); return; }
  const batida = J?.est === 'acordes' && J.modo !== 'ouvir' && !J.pausado, i = TECLAS.indexOf(e.key.toLowerCase());
  if (i >= 0) { e.preventDefault(); apertar(i); }
  else if (e.key === ' ' && batida) { e.preventDefault(); apertar(null); }
  else if (e.key === 'Escape' || (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON')) { e.preventDefault(); alternarPausa(); }
});
$('tela').addEventListener('pointerdown', e => {
  if (!J) return;
  if (J.est === 'acordes') { apertar(null); return; }
  const r = $('tela').getBoundingClientRect(), { x0, faixa } = geometria(r.width, r.height);
  const corda = Math.floor((e.clientX - r.left - x0) / faixa);
  if (corda >= -1 && corda <= 6) apertar(Math.max(0, Math.min(5, corda)));
});

function alternarPausa() {
  if (!J) { sair(); return; }
  if (J.fim) return;
  if (J.pausado) {
    J.pausado = false;
    J.gBase = J.gPausa; J.t0 = audio.currentTime + 0.4;
    J.pEvento = J.eventos.findIndex(e => e.g >= J.gBase); if (J.pEvento < 0) J.pEvento = J.eventos.length;
    if (J.modo === 'ouvir') {                // toca de novo o segundo que voltou
      const i = J.notas.findIndex(n => n.t >= J.gBase);
      J.pSom = J.iPend = i < 0 ? J.notas.length : i;
      for (let k = J.pSom; k < J.notas.length; k++) J.notas[k].estado = null;
    }
    J.toques = []; mic.lidoEm = null; mic.espectro = null;
    $('pausa').hidden = true; $('preparo').hidden = true;
    document.activeElement?.blur();
  } else {
    J.gPausa = tickAgora() - ticks(1);       // ao continuar, volta 1 segundo
    J.pausado = true; silenciar();
    $('pausa').hidden = false;
  }
}
$('bPausa').addEventListener('click', alternarPausa);
$('bContinuar').addEventListener('click', alternarPausa);
$('bRecomecar').addEventListener('click', () => { if (J) comecar(); });
$('bInteira').addEventListener('click', () => { if (J?.inteira) { J = J.inteira; comecar(); } });
$('bDeNovo').addEventListener('click', () => { if (J) comecar(); });
$('bSuaVez').addEventListener('click', () => iniciar(op.modo === 'ouvir' ? 'teclado' : op.modo));
$('bVerAcordes').addEventListener('click', () => {     // volta à tela dos acordes; "Começar" recomeça
  if (!J) return;
  J.fim = true; $('pausa').hidden = true; mostrarPreparo();
});
function sair() {
  pedido++;
  if (J) { J.fim = true; J = null; }
  silenciar(); desligarMicrofone();
  mostrarTela('menu');
}
$('bSair').addEventListener('click', sair);
$('bVoltar').addEventListener('click', sair);

// ---------- Repetir um trecho ----------
// Toca os compassos escolhidos em volta. Quem acerta 90% ganha 10% de velocidade; abaixo de 60%, volta 10%.
function repetir(i0, i1, vel, n = 1, msg = 'Prepare-se') {
  const F = J.inteira || J, ini = F.barras[i0], fim = F.barras[i1 + 1] ?? F.tFim;
  const conta = Math.max(2, Math.round(((F.barras[i0 + 1] ?? F.tFim) - ini) / F.tempo)) * F.tempo, dentro = t => t >= ini - 1 && t < fim - 1;
  const cliques = [];
  for (let k = 0; k * F.tempo < conta - 1; k++) cliques.push({ g: ini - conta + k * F.tempo, clique: true, forte: k === 0 });
  F.fim = true;
  J = { ...F, inteira: F, loop: { i0, i1, vel, n, msg }, ini, tFim: fim, L: conta - ini, tpm: F.tpm100 * vel / 100, quadroId: 0,
    notas: F.notas.filter(x => dentro(x.t)).map(x => ({ ...x, dur: Math.min(x.dur, fim - x.t) })),
    eventos: [...cliques, ...F.eventos.filter(e => !e.clique && dentro(e.g)).map(e => ({ ...e, dur: Math.min(e.dur, fim - e.g) }))] };
  comecar();
}
function outraVolta() {
  const { i0, i1, vel, n } = J.loop, { perfeito, bom } = J.cont, c = (perfeito + bom) / (J.notas.length || 1);
  if (J.modo === 'ouvir') { repetir(i0, i1, vel, n + 1, 'De novo'); return; }
  const pct = Math.round(c * 100) + '%';
  if (c >= 0.9 && vel >= 100) repetir(i0, i1, vel, n + 1, `${pct}: trecho dominado!`);
  else if (c >= 0.9) repetir(i0, i1, Math.min(100, vel + 10), n + 1, `${pct}: um pouco mais rápido`);
  else if (c < 0.6 && vel > 40) repetir(i0, i1, vel - 10, n + 1, `${pct}: mais devagar`);
  else repetir(i0, i1, vel, n + 1, `${pct}: de novo`);
}
const compassoEm = (F, g) => { let i = 0; while (i + 1 < F.barras.length && F.barras[i + 1] <= g + 1) i++; return i; };
function voltarAPausa() { $('trecho').hidden = $('troca').hidden = true; $('pausa').hidden = false; }
$('bTrecho').addEventListener('click', () => {
  if (!J) return;
  const F = J.inteira || J, n = F.barras.length;
  const nome = i => { const s = [...F.trechos].reverse().find(p => p.t <= F.barras[i] + 1); return `${i + 1}${s ? ` · ${s.txt}` : ''}`; };
  const opcoes = F.barras.map((_, i) => `<option value="${i}">${nome(i)}</option>`).join('');
  const i0 = J.loop ? J.loop.i0 : Math.max(0, Math.min(n - 4, compassoEm(F, J.gPausa + ticks(1)) - 1));
  $('tcDe').innerHTML = $('tcAte').innerHTML = opcoes;
  $('tcDe').value = i0; $('tcAte').value = J.loop ? J.loop.i1 : Math.min(n - 1, i0 + 3);
  $('tcVel').value = J.loop ? Math.round(J.loop.vel / 10) * 10 : 70;
  $('pausa').hidden = true; $('trecho').hidden = false;
});
$('tcDe').addEventListener('change', () => { if (+$('tcAte').value < +$('tcDe').value) $('tcAte').value = Math.min($('tcAte').options.length - 1, +$('tcDe').value + 3); });
$('tcAte').addEventListener('change', () => { if (+$('tcAte').value < +$('tcDe').value) $('tcDe').value = Math.max(0, +$('tcAte').value - 3); });
$('tcComecar').addEventListener('click', () => { if (J) repetir(+$('tcDe').value, +$('tcAte').value, +$('tcVel').value); });
$('tcVoltar').addEventListener('click', voltarAPausa);

// os quatro compassos com mais erros
function trechoDificil() {
  const erros = J.barras.map(() => 0);
  for (const n of J.notas) if (n.estado === 'erro') erros[compassoEm(J, n.t)]++;
  let melhor = 0, max = -1;
  for (let i = 0; i <= Math.max(0, erros.length - 4); i++) { const s = erros.slice(i, i + 4).reduce((a, b) => a + b, 0); if (s > max) { max = s; melhor = i; } }
  return [melhor, Math.min(erros.length - 1, melhor + 3)];
}
$('bDificil').addEventListener('click', () => { if (J) repetir(...trechoDificil(), Math.max(50, Math.min(100, op.vel) - 30)); });

// a troca de acorde (ou a nota) em que a pessoa mais errou
function maiorDificuldade() {
  const itens = new Map(), soma = (k, erro) => { const v = itens.get(k) || [0, 0]; v[0] += erro ? 1 : 0; v[1]++; itens.set(k, v); };
  if (J.est === 'melodia') for (const n of J.notas) soma(`Nota mais difícil: ${n.nome}, corda ${NOMES_CORDAS[n.corda]}, casa ${n.casa}`, n.estado === 'erro');
  else {
    const errou = new Map();
    for (const n of J.notas) errou.set(n.acorde, errou.get(n.acorde) || n.estado === 'erro');
    J.blocos.forEach((b, i) => { const a = J.blocos[i - 1]; if (a && a.nome !== b.nome && errou.has(b)) soma(`Troca mais difícil: ${a.nome} → ${b.nome}`, errou.get(b)); });
  }
  const [pior] = [...itens].filter(([, v]) => v[0]).sort((a, b) => b[1][0] - a[1][0] || b[1][0] / b[1][1] - a[1][0] / a[1][1]);
  return pior ? `${pior[0]} (${pior[1][0]} ${pior[1][0] === 1 ? 'erro' : 'erros'} em ${pior[1][1]})` : '';
}

// no ritmo: quanto acertou em cada direção da mão, e o que fazer se a subida está falhando
function acertoPorSentido() {
  const pct = s => { const v = J.notas.filter(n => n.sentido === s && n.estado !== 'tocada'); return v.length ? Math.round(v.filter(n => n.estado !== 'erro').length / v.length * 100) : null; };
  const baixo = pct('D'), cima = pct('U');
  if (baixo === null || cima === null) return '';
  const mic = J.modo === 'mic', partes = [`Para baixo: ${baixo}% · Para cima: ${cima}%.`];
  if (mic && J.outros) partes.push(`Ouvi outro acorde ${J.outros} ${J.outros === 1 ? 'vez' : 'vezes'}.`);
  if (cima < baixo - 15) partes.push(mic ? 'Na subida, toque um pouco mais forte, pegando as 3 ou 4 cordas finas.' : 'A subida cai no "e", entre um tempo e outro.');
  return partes.join(' ');
}

// ---------- Trocar um acorde ----------
let trocaIdx = 0;      // posição em J.blocos
$('trRaiz').innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(r => `<option value="${r}">${nomeRaiz(r, 0)}</option>`).join('');
$('bTrocar').addEventListener('click', () => {
  if (!J) return;
  const g = J.gPausa + ticks(1);
  trocaIdx = Math.max(0, J.blocos.findIndex(b => b.t + b.dur > g)); $('pausa').hidden = true; $('troca').hidden = false; mostrarTroca();
});
function mostrarTroca(doAcorde = true) {
  const b = J.blocos[trocaIdx], F = J.inteira || J;
  if (doAcorde) { $('trRaiz').value = b.forma.raiz; $('trTipo').value = b.forma.tipo; }
  const forma = formaDe(+$('trRaiz').value, $('trTipo').value, op.harmonia === 'simples'), igual = forma.raiz === b.forma.raiz && forma.tipo === b.forma.tipo;
  $('trOnde').textContent = `Compasso ${compassoEm(F, b.t) + 1}: ${b.nome}`;
  $('trAntes').disabled = trocaIdx === 0; $('trDepois').disabled = trocaIdx === J.blocos.length - 1;
  $('trTodos').textContent = `Em todos os ${b.nome}`;
  $('trAqui').disabled = $('trTodos').disabled = igual;
  $('trDesfazer').hidden = !loja.ler('trocas', {})[chaveTrocas(musica)];
  pintarDiagrama($('trDesenho'), forma, nomeAcorde(forma.raiz, forma.tipo, 0), TEMA_PAPEL, 104, 142);
  return forma;
}
for (const id of ['trRaiz', 'trTipo']) $(id).addEventListener('change', () => { const f = mostrarTroca(false); silenciar(); tocarBatida(notasDaForma(f, J.capo)); });
$('trDesenho').addEventListener('click', () => { silenciar(); tocarBatida(notasDaForma(mostrarTroca(false), J.capo)); });
$('trAntes').addEventListener('click', () => { trocaIdx--; mostrarTroca(); });
$('trDepois').addEventListener('click', () => { trocaIdx++; mostrarTroca(); });
function gravarTroca(muda) {
  const todas = loja.ler('trocas', {}), k = chaveTrocas(musica), desde = J.blocos[trocaIdx].t, { modo } = J;
  const t = muda(todas[k] || {});
  if (t) todas[k] = t; else delete todas[k];
  loja.gravar('trocas', todas);
  J.fim = true; J = preparar(musica, modo); comecar(J.barras[Math.max(0, compassoEm(J, desde))]);      // continua do compasso em que parou
}
const trocar = quais => gravarTroca(t => {
  for (const b of quais) t[b.idx] = [mod12(+$('trRaiz').value + J.capo), $('trTipo').value];
  return t;
});
$('trAqui').addEventListener('click', () => trocar([J.blocos[trocaIdx]]));
$('trTodos').addEventListener('click', () => trocar(acordesDaMusica(musica).blocos.filter(b => b.nome === J.blocos[trocaIdx].nome)));
$('trDesfazer').addEventListener('click', () => gravarTroca(() => null));
$('trVoltar').addEventListener('click', voltarAPausa);

// ---------- Atraso do som ----------
// A pessoa bate junto com 12 cliques; a mediana da diferença é o atraso (fone Bluetooth chega a 0,3 s).
let medida = null;
function textoAtraso() { $('atrasoTxt').textContent = op.atraso ? `Atraso ajustado: ${op.atraso} ms.` : 'Fone Bluetooth ou som atrasado? Ajuste aqui.'; $('bZerarAtraso').hidden = !op.atraso; }
$('bAtraso').addEventListener('click', () => {
  if (medida) { fimDaMedida(false); return; }
  const a = obterAudio(); silenciar(); pararTesteMic();
  medida = { t0: a.currentTime + 0.8, bat: [], passo: 0.7, n: 12 };
  for (let k = 0; k < medida.n; k++) somClique(k % 4 === 0, medida.t0 + k * medida.passo);
  $('bAtraso').textContent = 'Cancelar'; $('bBater').hidden = false; $('bZerarAtraso').hidden = true;
  $('atrasoTxt').textContent = 'Escute os cliques e bata junto.';
  medida.timer = setTimeout(() => fimDaMedida(true), (0.8 + medida.n * medida.passo + 0.5) * 1000);
});
function bater() {
  if (!medida) return;
  medida.bat.push(audio.currentTime - latenciaInformada());
  $('bBater').classList.add('soando'); setTimeout(() => $('bBater').classList.remove('soando'), 90);
}
$('bBater').addEventListener('pointerdown', bater);
addEventListener('keydown', e => { if (medida && e.key === ' ' && !e.repeat) { e.preventDefault(); bater(); } });
function fimDaMedida(valer) {
  const m = medida; medida = null; clearTimeout(m.timer); silenciar();
  $('bAtraso').textContent = 'Ajustar o atraso do som'; $('bBater').hidden = true;
  textoAtraso();
  if (!valer) return;
  // cada batida contra o clique mais perto, contando que o atraso fica entre −0,2 e 0,5 s; as duas primeiras são de aquecimento
  const d = m.bat.map(t => { const x = t - m.t0, k = Math.round((x - 0.15) / m.passo); return k >= 2 && k < m.n ? x - k * m.passo : null; }).filter(x => x !== null).sort((a, b) => a - b);
  const med = d[Math.floor(d.length / 2)], firme = d.filter(x => Math.abs(x - med) < 0.07).length;
  if (d.length < 6 || firme < d.length * 0.6) { $('atrasoTxt').textContent = 'Não deu para medir: as batidas ficaram irregulares. Tente de novo.'; return; }
  op.atraso = Math.abs(med) < 0.02 ? 0 : Math.round(med * 1000); atrasoMedido = op.atraso / 1000; salvarOpcoes(); textoAtraso();
  if (!op.atraso) $('atrasoTxt').textContent = 'Está no tempo certo: não precisa de ajuste.';
}
$('bZerarAtraso').addEventListener('click', () => { op.atraso = 0; atrasoMedido = 0; salvarOpcoes(); textoAtraso(); });
textoAtraso();

$('bLetras').addEventListener('click', () => $('arqLetras').click());
$('arqLetras').addEventListener('change', async () => { const [f] = $('arqLetras').files; if (f) await carregarLetras(f); $('arqLetras').value = ''; });
textoLetras();

document.addEventListener('visibilitychange', () => { if (document.hidden && J && !J.pausado && !J.fim) alternarPausa(); });

// ---------- Fim ----------
function terminar() {
  if (J.loop) { outraVolta(); return; }
  J.fim = true;
  const ouviu = J.modo === 'ouvir';
  for (const id of ['rEstrelas', 'rRecorde', 'rNumeros', 'rDetalhe']) $(id).hidden = ouviu;
  $('bSuaVez').hidden = !ouviu; $('bDeNovo').textContent = ouviu ? 'Ouvir de novo' : 'Jogar de novo';
  $('bDeNovo').className = ouviu ? 'secundario' : 'principal';
  $('bDificil').hidden = ouviu || !J.cont.erro; $('rDificil').hidden = $('rSentido').hidden = ouviu;
  if (ouviu) { $('rTitulo').textContent = 'Agora é a sua vez'; $('resultado').hidden = false; return; }
  const total = J.notas.filter(n => n.estado !== 'tocada').length || 1, { perfeito, bom, erro } = J.cont;
  const acertos = (perfeito + bom) / total;
  const estrelas = acertos >= 0.95 ? 3 : acertos >= 0.8 ? 2 : acertos >= 0.6 ? 1 : 0;
  const recordes = loja.ler('recordes', {}), k = J.chave, ant = recordes[k];
  const novo = !J.parcial && J.pontos > (ant?.pontos ?? 0);
  if (novo) recordes[k] = { pontos: J.pontos, estrelas: Math.max(estrelas, ant?.estrelas || 0) };
  else if (ant && !J.parcial && estrelas > ant.estrelas) ant.estrelas = estrelas;
  loja.gravar('recordes', recordes);
  $('rEstrelas').innerHTML = [0, 1, 2].map(i => `<span class="${i < estrelas ? '' : 'apagada'}">★</span>`).join('');
  $('rTitulo').textContent = estrelas === 3 ? 'Excelente!' : estrelas === 2 ? 'Muito bem!' : estrelas === 1 ? 'Bom começo!' : 'Continue praticando!';
  $('rRecorde').textContent = novo && ant ? 'Novo recorde' : ant ? `Recorde: ${ant.pontos.toLocaleString('pt-BR')} pontos` : '';
  $('rPontos').textContent = J.pontos.toLocaleString('pt-BR');
  $('rAcertos').textContent = Math.round(acertos * 100) + '%';
  $('rCombo').textContent = J.maxCombo;
  $('rDetalhe').textContent = `${perfeito} perfeitas · ${bom} boas · ${erro} erradas`;
  $('rDificil').textContent = maiorDificuldade();
  $('rSentido').textContent = acertoPorSentido();
  $('resultado').hidden = false;
}

// ---------- Desenho ----------
function geometria(W, H) {
  // pista larga: ocupa a maior parte da tela, sem passar de 1100 px. Com acordes, sobra lugar para os dois
  // desenhos: dos lados em tela larga, em cima das pistas no celular
  const comAcordes = J && J.est !== 'melodia', dosLados = comAcordes && W >= 760;
  let larg = Math.min(W - 16, Math.max(520, W * 0.64), 1100);
  if (dosLados) larg = Math.min(larg, W - 320);
  // no celular os desenhos têm de ser grandes o bastante para ler o número do dedo
  const hDes = Math.round(Math.max(112, Math.min(134, H * 0.18))), wDes = Math.min(144, (W - 44) / 2);
  const x0 = (W - larg) / 2, topo = comAcordes && !dosLados ? 84 + hDes + (J.menorVao ? 62 : 8) : 0;
  const yToque = H - Math.max(78, Math.min(124, H * 0.14)) - (comLetra() ? ALTURA_LETRA - 6 : 0);
  let pxSeg = Math.max(130, (yToque - topo - 20) / 1.8);
  if (J?.menorVao) pxSeg = Math.max(pxSeg, Math.min((yToque - topo) / 0.9, 56 / J.menorVao));     // setas próximas: a pista anda mais rápido, para não encavalar
  return { larg, x0, faixa: larg / 6, yToque, topo, dosLados, comAcordes, pxSeg, hDes, wDes };
}

const comLetra = () => op.letra && J?.letra?.length > 0;

function avisar(l1, l2, grande = '') {
  $('aviso').innerHTML = (grande ? `<div class="grande">${grande}</div>` : '') + (l1 ? `<div class="linha1">${l1}</div>` : '') + (l2 ? `<div class="linha2">${l2}</div>` : '');
}

function atualizarHud(g) {
  $('hPontos').textContent = J.modo === 'ouvir' ? '' : J.pontos.toLocaleString('pt-BR');
  const m = multiplicador(), ini = J.ini || 0;
  $('hCombo').textContent = J.combo >= 3 && J.modo !== 'ouvir' ? `combo ${J.combo}${m > 1 ? ' · ×' + m : ''}` : '';
  $('barra').style.width = `${Math.max(0, Math.min(100, (g - ini) / (J.tFim - ini) * 100))}%`;
  if (g < ini) {
    const faltam = Math.ceil((ini - g) / J.tempo);
    const conta = faltam <= 4 ? String(faltam) : '';
    if (J.loop) avisar(...(J.loop.msg + ':').split(':').slice(0, 2), conta);
    else if (J.intro) avisar('Introdução ao órgão', conta ? 'prepare a mão' : 'escute e prepare-se', conta);
    else avisar('Prepare-se', '', conta);
  } else {
    const p = J.pausas.find(p => g >= p.ini && g < p.fim);
    if (p) avisar(`${p.estrofe}ª estrofe`, 'prepare a mão', String(Math.ceil((p.fim - g) / J.tempo)));
    else if ($('aviso').firstChild) $('aviso').innerHTML = '';
  }
}

function rRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

function desenhar(g) {
  const c = $('tela'), ctx = c.getContext('2d'), dpr = devicePixelRatio || 1;
  const W = c.clientWidth, H = c.clientHeight;
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const geo = geometria(W, H), { larg, x0, faixa, yToque, pxSeg, topo } = geo;
  $('aviso').style.top = topo ? `${Math.round(topo + (yToque - topo) * 0.42)}px` : '';      // a contagem não cobre os desenhos
  const pxTick = pxSeg * 60 / J.tpm;
  const Y = t => yToque - (t - g) * pxTick;
  const agora = performance.now(), cx = i => x0 + faixa * (i + 0.5);
  const cab = Math.max(48, Math.min(104, faixa * 0.6)), largN = Math.min(faixa * 0.9, cab * 1.7);
  const acesa = i => agora - J.aceso[i] < 150;

  // fundo e escala de jacarandá, com o veio da madeira
  ctx.fillStyle = '#160b07'; ctx.fillRect(0, 0, W, H);
  const madeira = ctx.createLinearGradient(x0, 0, x0 + larg, 0);
  for (const [p, cor] of [[0, '#27130c'], [0.18, '#3a1e13'], [0.34, '#2f170e'], [0.55, '#422418'], [0.76, '#31190f'], [1, '#27130c']]) madeira.addColorStop(p, cor);
  ctx.fillStyle = madeira; ctx.fillRect(x0, topo, larg, H - topo);
  ctx.fillStyle = '#6b4a34'; ctx.fillRect(x0 - 2, topo, 2, H); ctx.fillRect(x0 + larg, topo, 2, H);

  ctx.save();
  ctx.beginPath(); ctx.rect(0, topo, W, H - topo); ctx.clip();

  // luz na pista da corda que está soando
  for (let i = 0; i < 6; i++) if (acesa(i)) {
    const luz = ctx.createLinearGradient(0, yToque, 0, yToque - H * 0.4);
    luz.addColorStop(0, CORES[i] + '40'); luz.addColorStop(1, CORES[i] + '00');
    ctx.fillStyle = luz; ctx.fillRect(x0 + faixa * i, yToque - H * 0.4, faixa, H * 0.4);
  }

  // linhas de compasso, como os trastes
  ctx.strokeStyle = '#d8c9ad2e'; ctx.lineWidth = 1.5;
  for (const t of J.barras) {
    const y = Y(t);
    if (y < topo) break;
    if (y > yToque) continue;
    ctx.beginPath(); ctx.moveTo(x0, Math.round(y) + 0.5); ctx.lineTo(x0 + larg, Math.round(y) + 0.5); ctx.stroke();
  }

  // cordas: mais grossas no grave
  const esp = Math.max(0.8, Math.min(1.4, faixa / 110));
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = acesa(i) ? CORES[i] : i < 3 ? '#b79a6a' : '#b8b0a2';
    ctx.globalAlpha = acesa(i) ? 1 : 0.55;
    ctx.lineWidth = (3.6 - i * 0.5) * esp;
    ctx.beginPath(); ctx.moveTo(cx(i), topo); ctx.lineTo(cx(i), yToque); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // notas
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const altB = J.menorVao ? 66 : Math.max(66, Math.min(100, faixa * 0.72));
  for (const n of J.notas) {
    const yC = Y(n.t), yF = Y(n.t + n.dur) + 6;   // pequeno espaço entre notas seguidas
    if (yC < topo - altB) break;
    if (yF > H) continue;
    const errada = n.estado === 'erro', certa = n.estado && !errada;
    if (n.repete) { if (!certa && yC < yToque + 22) desenharRitmo(ctx, n, yC, geo, errada); continue; }
    if (n.midis) { if (!certa) desenharBatida(ctx, n, yC, yF, geo, altB, errada); continue; }
    const x = cx(n.corda), cor = errada ? '#5a4236' : CORES[n.corda];
    const tocando = certa && g >= n.t && g <= n.t + n.dur;
    // haste: a duração da nota
    const base = certa ? Math.min(yC, yToque) : yC;
    if (base - yF > 4 && !n.dedo) {
      ctx.globalAlpha = errada ? 0.5 : tocando ? 0.9 : 0.4;
      ctx.fillStyle = cor;
      ctx.fillRect(x - cab * 0.12, yF, cab * 0.24, base - yF);
      ctx.globalAlpha = 1;
    }
    if (certa) continue;
    // cabeça: a casa bem grande; embaixo, o nome da nota ou o dedo da mão direita
    ctx.fillStyle = cor; rRect(ctx, x - largN / 2, yC - cab / 2, largN, cab, 5); ctx.fill();
    ctx.fillStyle = '#00000030'; ctx.fillRect(x - largN / 2 + 3, yC + cab / 2 - 3, largN - 6, 3);
    ctx.fillStyle = errada ? '#a08d78' : '#1a0f0a';
    ctx.font = `900 ${Math.round(cab * 0.68)}px ${SERIF}`;
    ctx.fillText(String(n.casa), x, yC - cab * 0.13);
    ctx.font = n.dedo ? `italic 700 ${Math.round(cab * 0.36)}px ${SERIF}` : `700 ${Math.max(13, Math.round(cab * 0.26))}px ${SANS}`;
    ctx.fillText(n.dedo || n.nome, x, yC + cab * (n.dedo ? 0.29 : 0.33));
  }

  // as notas surgem do escuro no alto da pista
  const hN = (yToque - topo) * 0.16, nevoa = ctx.createLinearGradient(0, topo, 0, topo + hN);
  nevoa.addColorStop(0, '#160b07'); nevoa.addColorStop(1, '#160b0700');
  ctx.fillStyle = nevoa; ctx.fillRect(x0 - 2, topo, larg + 4, hN);
  ctx.restore();

  // o que já passou da linha some no escuro, para não brigar com o nome das cordas
  ctx.fillStyle = '#160b07e0'; ctx.fillRect(x0 - 2, yToque, larg + 4, H - yToque);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  // rastilho: a linha de toque
  ctx.fillStyle = '#e8dfcc'; ctx.fillRect(x0 - 8, yToque - 3, larg + 16, 6);
  for (let i = 0; i < 6; i++) {
    if (acesa(i)) { ctx.fillStyle = CORES[i]; ctx.fillRect(cx(i) - faixa * 0.4, yToque - 3, faixa * 0.8, 6); }
    ctx.fillStyle = acesa(i) ? CORES[i] : '#e8dfcc';
    ctx.font = `700 ${Math.round(Math.min(26, 14 + faixa / 20))}px ${SERIF}`;
    ctx.fillText(NOMES_CORDAS[i], cx(i), yToque + 23);
    if (J.modo === 'teclado' && J.est !== 'acordes') {
      ctx.fillStyle = '#a08d78'; ctx.font = `600 11px ${SANS}`;
      ctx.fillText(faixa > 90 ? 'TECLA ' + TECLAS[i].toUpperCase() : TECLAS[i].toUpperCase(), cx(i), yToque + 44);
    }
  }
  if (J.modo === 'teclado' && J.est === 'acordes') {
    ctx.fillStyle = '#a08d78'; ctx.font = `600 11px ${SANS}`; ctx.fillText('ESPAÇO OU TOQUE NA TELA', W / 2, yToque + 46);
  }

  // o que o microfone ouviu, e o medidor de volume com a marca do limiar
  if (J.modo === 'mic') {
    const y = yToque + 46, mw = Math.min(220, larg * 0.5), mx = W / 2 - mw / 2, my = y + 13;
    ctx.font = `500 13px ${SANS}`; ctx.fillStyle = J.ouvido ? '#e8dfcc' : '#a08d78';
    ctx.fillText(J.ouvido ? 'ouvi ' + J.ouvido : 'escutando…', W / 2, y);
    ctx.fillStyle = '#3a2318'; ctx.fillRect(mx, my, mw, 4);
    ctx.fillStyle = mic.nivel >= mic.limiar ? '#93b98a' : '#a08d78'; ctx.fillRect(mx, my, mw * posNivel(mic.nivel) / 100, 4);
    ctx.fillStyle = '#e8dfcc'; ctx.fillRect(mx + mw * posNivel(mic.limiar) / 100, my - 2, 2, 8);
  }

  if (comLetra()) desenharLetra(ctx, g, W, H);
  if (geo.comAcordes) desenharPainel(ctx, g, geo, W, H);

  // acerto e erro
  J.efeitos = J.efeitos.filter(e => agora - e.t < 700);
  for (const e of J.efeitos) {
    const k = (agora - e.t) / 700, tam = Math.round(Math.min(24, 14 + faixa / 20));
    ctx.globalAlpha = 1 - k; ctx.fillStyle = e.cor;
    ctx.font = `italic 500 ${tam}px ${SERIF}`;
    const meia = ctx.measureText(e.texto).width / 2 + 4;      // não deixa o texto sair da tela nas pistas das pontas
    const x = e.corda === null ? W / 2 : Math.max(meia, Math.min(W - meia, cx(e.corda)));
    ctx.shadowColor = '#160b07'; ctx.shadowBlur = 6;
    ctx.fillText(e.texto, x, yToque - cab * 0.8 - k * 34);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;

  // estrofe ou parte da música
  const tr = g >= 0 && [...J.trechos].reverse().find(p => g >= p.t);
  if (tr) {
    ctx.textAlign = 'left'; ctx.fillStyle = '#c9b69a'; ctx.font = `600 11px ${SANS}`;
    if (topo) ctx.fillText(tr.txt.toUpperCase(), 12, 60, 130);                    // celular: ao lado dos desenhos
    else if (x0 > 110) ctx.fillText(tr.txt.toUpperCase(), 18, 72, x0 - 30);             // computador: fora das pistas
    else { ctx.shadowColor = '#160b07'; ctx.shadowBlur = 6; ctx.fillText(tr.txt.toUpperCase(), 12, 64); ctx.shadowBlur = 0; }
  }
}

// a barra de um acorde: a cifra e a casa de cada corda
function desenharBatida(ctx, n, yC, yF, geo, altB, errada) {
  const { x0, larg, faixa } = geo, a = n.acorde;
  if (!n.sentido && yC - yF > altB / 2 + 4) {
    ctx.globalAlpha = 0.07; ctx.fillStyle = '#e8dfcc';
    ctx.fillRect(x0 + 6, yF, larg - 12, yC - yF); ctx.globalAlpha = 1;
  }
  const y = yC - altB / 2, hNome = altB * 0.44;
  ctx.fillStyle = errada ? '#5a4236' : '#e8dfcc'; rRect(ctx, x0 + 3, y, larg - 6, altB, 6); ctx.fill();
  ctx.fillStyle = errada ? '#4a342a' : '#2f5a45'; rRect(ctx, x0 + 3, y, larg - 6, hNome, [6, 6, 0, 0]); ctx.fill();
  ctx.fillStyle = errada ? '#a08d78' : '#f3ede1'; ctx.font = `700 ${Math.round(hNome * 0.86)}px ${SERIF}`;
  ctx.fillText(a.nome, x0 + larg / 2, y + hNome * 0.55);
  if (n.sentido) for (const x of [0.5, 5.5]) seta(ctx, x0 + faixa * x, y + hNome / 2, hNome * 0.72, n.sentido === 'D');
  const yN = y + hNome + (altB - hNome) * 0.54;
  for (let i = 0; i < 6; i++) {
    const c = a.forma.casas[i];
    ctx.fillStyle = errada ? '#a08d78' : c === null ? '#a3917a' : '#1a0f0a';
    ctx.font = `${c === null ? 600 : 900} ${Math.round(altB * 0.42)}px ${SERIF}`;
    ctx.fillText(c === null ? '×' : String(c), x0 + faixa * (i + 0.5), yN);
  }
}

// o acorde de agora e o próximo, desenhados
function desenharPainel(ctx, g, geo, W, H) {
  let i = J.blocos.findIndex(b => b.t + b.dur > g + 1); if (i < 0) i = J.blocos.length - 1;
  const agora = J.blocos[i], prox = J.blocos.slice(i + 1).find(b => b.nome !== agora.nome);
  const quadro = (b, x, y, w, h, rot, apagado) => {
    ctx.fillStyle = '#c9b69a'; ctx.font = `600 11px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(rot, x + w / 2, y);
    if (!b) return;
    ctx.globalAlpha = apagado ? 0.72 : 1;
    desenharAcorde(ctx, b.forma, x, y + 10, w, h, TEMA_JOGO, b.nome);
    ctx.globalAlpha = 1;
  };
  if (geo.dosLados) {
    const lado = geo.x0 - 10, w = Math.min(170, lado - 14), h = Math.min(w * 1.36, H * 0.5), y = Math.max(96, H * 0.24);
    quadro(agora, (lado - w) / 2, y, w, h, 'AGORA');
    quadro(prox, W - lado + (lado - w) / 2, y, w, h, 'PRÓXIMO', true);
    if (J.menorVao && y + h + 90 < H) desenharQuadroBatida(ctx, g, (lado - Math.min(lado - 14, 230)) / 2, y + h + 26, Math.min(lado - 14, 230), 50);
  } else {
    const h = geo.hDes, w = geo.wDes, y = 74, meio = W / 2;
    quadro(agora, meio - w - 8, y, w, h, 'AGORA');
    quadro(prox, meio + 8, y, w, h, 'PRÓXIMO', true);
    if (J.menorVao) desenharQuadroBatida(ctx, g, W / 2 - Math.min(W - 24, 420) / 2, y + h + 16, Math.min(W - 24, 420), 48);
  }
}

addEventListener('resize', () => { if (J && J.pausado) desenhar(J.gPausa); });
