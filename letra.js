// A letra do hino, sílaba por sílaba, junto com a melodia. Vem da própria partitura, buscada na hora.

// sílabas na ordem de execução: [{ t, txt, fim }] (fim: termina a palavra)
function silabasDaPartitura(part) {
  const out = [];
  for (const s of part.seq) {
    const M = part.medidas[s.m], linha = s.estrofe - 1;
    const evs = M.eventos[0].filter(e => e.letra && e.tick < M.inicio + M.len - 1).sort((a, b) => a.tick - b.tick);
    // no coro a letra é escrita uma vez só, na primeira linha
    const no = evs.some(e => e.letra[linha]) ? linha : 0;
    for (const e of evs) {
      const l = e.letra[no], t = s.inicio + e.tick - M.inicio;
      if (!l?.txt || out.length && Math.abs(out[out.length - 1].t - t) < 2) continue;
      out.push({ t, txt: l.txt.replace(/^\W*\d+\s*[.ªº)-]*\s*/, '').replace(/\s*\u203f\s*|\.?[_~]+-?/g, ' ').trim(), silaba: l.silaba, estrofe: s.estrofe });
    }
  }
  // a palavra acaba quando a próxima sílaba começa outra: vale mais que a marca desta, que às vezes vem errada
  const letra = out.filter(x => x.txt);
  letra.forEach((x, i) => { const p = letra[i + 1]; x.fim = !p || p.estrofe !== x.estrofe || p.silaba === 'begin' || (p.silaba === 'single' && x.silaba !== 'begin' && x.silaba !== 'middle') || /[,;:.!?]$/.test(x.txt); });
  for (const x of letra) if (/^Cris$/i.test(x.txt)) x.fim = false;      // "Cris-to": há partitura que marca como palavra inteira
  return letra;
}

// junta as sílabas em versos curtos: quebra na pontuação ou quando a linha enche, nunca no meio da palavra
function versosDaLetra(silabas, max = 34) {
  const versos = [];
  let v = null, palavra = [];
  const tam = l => l.reduce((n, s) => n + s.txt.length + (s.fim ? 1 : 0), 0);
  for (const s of silabas) {
    palavra.push(s);
    if (!s.fim) continue;
    const ant = v?.[v.length - 1];
    if (!v || tam(v) + tam(palavra) > max || ant.estrofe !== palavra[0].estrofe || (/[,;:.!?]["”']?$/.test(ant.txt) && tam(v) >= 16)) versos.push(v = []);
    v.push(...palavra); palavra = [];
  }
  if (palavra.length) { if (!v) versos.push(v = []); v.push(...palavra); }
  return versos.map(l => ({ t: l[0].t, silabas: l }));
}

// embaixo dos nomes das cordas: o verso de agora, com a sílaba cantada acesa, e o próximo
function desenharLetra(ctx, g, W, H) {
  const { letra } = J;
  let i = letra.length - 1;
  while (i > 0 && letra[i].t > g + J.tempo * 0.5) i--;            // o verso entra meio tempo antes
  const escrever = (v, y, corpo, apagado) => {
    const pedacos = v.silabas.map(s => s.txt + (s.fim ? ' ' : ''));
    ctx.font = `500 ${corpo}px ${SERIF}`;
    let larg = pedacos.reduce((n, p) => n + ctx.measureText(p).width, 0);
    if (larg > W - 24) { corpo *= (W - 24) / larg; ctx.font = `500 ${corpo}px ${SERIF}`; larg = pedacos.reduce((n, p) => n + ctx.measureText(p).width, 0); }
    let x = (W - larg) / 2;
    v.silabas.forEach((s, k) => {
      const prox = v.silabas[k + 1]?.t ?? letra[i + 1]?.t ?? Infinity;
      ctx.fillStyle = apagado ? '#8d7b67' : s.t === null || g < s.t ? '#e8dfcc' : g < prox ? '#f1c75b' : '#b09c80';
      ctx.fillText(pedacos[k], x, y); x += ctx.measureText(pedacos[k]).width;
    });
  };
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const corpo = Math.max(17, Math.min(24, W / 40));
  escrever(letra[i], H - ALTURA_LETRA + 8, corpo, false);
  if (letra[i + 1]) escrever(letra[i + 1], H - ALTURA_LETRA + 8 + corpo * 1.35, corpo * 0.76, true);
  ctx.textAlign = 'center';
}
const ALTURA_LETRA = 57;

// ---------- Letras dos avulsos ----------
// Não ficam no site: a pessoa carrega um arquivo dela, e ele fica só neste aparelho.
// Formato: { tipo: 'letras-avulsos', letras: { número: [[posição do acorde, [linhas]], ...] } }
const letrasAvulsos = () => loja.ler('letras', null);
function versosDoAvulso(a, blocos, tFim) {
  const L = letrasAvulsos()?.[a.num] || [], out = [];
  L.forEach(([i, linhas], k) => {
    const ini = blocos[i]?.t, fim = blocos[L[k + 1]?.[0]]?.t ?? tFim;
    if (ini === undefined) return;
    // linha comprida vira pedaços parecidos, sem cortar palavra
    const partes = linhas.flatMap(l => {
      const alvo = l.length / Math.ceil(l.length / 42), out = [''];
      for (const p of l.split(' ')) {
        const u = out[out.length - 1];
        if (u && u.length + p.length / 2 > alvo) out.push(p); else out[out.length - 1] = u ? u + ' ' + p : p;
      }
      return out;
    });
    const total = partes.reduce((n, p) => n + p.length, 0);
    let t = ini;
    for (const p of partes) { out.push({ t, silabas: [{ t: null, txt: p, fim: true }] }); t += (fim - ini) * p.length / total; }
  });
  return out;
}
function textoLetras() {
  const n = Object.keys(letrasAvulsos() || {}).length;
  document.getElementById('letrasTxt').textContent = n ? `Letra carregada em ${n} hinos, só neste aparelho.` : '';
  document.getElementById('bLetras').textContent = n ? 'Trocar o arquivo de letras' : 'Carregar as letras';
}
async function carregarLetras(arquivo) {
  const aviso = document.getElementById('letrasTxt');
  try {
    const d = JSON.parse(await arquivo.text());
    const certo = d.tipo === 'letras-avulsos' && Object.values(d.letras).every(l => Array.isArray(l) && l.every(([i, x]) => Number.isInteger(i) && x.every(y => typeof y === 'string')));
    if (!certo) throw new Error('formato');
    loja.gravar('letras', d.letras);
    if (!letrasAvulsos()) throw new Error('sem espaço');
    textoLetras();
  } catch (err) { console.warn(err); aviso.textContent = 'Este arquivo não é o das letras dos avulsos.'; }
}
