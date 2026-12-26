// Leitor de partitura: lê os arquivos MuseScore 2 (.mscx) do Hinário 5 e monta a ordem de execução
// (com repetições, casas e estrofes) e a lista de notas com o tempo de cada uma.
// Os arquivos são buscados direto do repositório público do autor, não ficam guardados aqui.


function urlPartitura(afinacao, tipo, numero) {
  return `https://raw.githubusercontent.com/eneiasramos/ccb-hinario-5-${afinacao}/master/${afinacao}/musescore/xml/${tipo}-${numero}.mscx`;
}

const TPQ = 480; // ticks por semínima (igual ao MuseScore)
const DUR = { whole: 1920, half: 960, quarter: 480, eighth: 240, '16th': 120, '32nd': 60, '64th': 30 };
const VFDUR = { whole: 'w', half: 'h', quarter: 'q', eighth: '8', '16th': '16', '32nd': '32', '64th': '64' };
const TONS = { '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F', 0: 'C',
  1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F#', 7: 'C#' };
const CLAVES = { G: 'treble', G8vb: 'treble', G8va: 'treble', F: 'bass', F8vb: 'bass', C1: 'soprano', C3: 'alto', C4: 'tenor' };
const PAUSA = { treble: 'b/4', bass: 'd/3', alto: 'c/4', tenor: 'a/3', soprano: 'g/4' };

const filho = (el, tag) => { for (const c of el.children) if (c.tagName === tag) return c; return null; };
const txtFilho = (el, tag) => filho(el, tag)?.textContent.trim();
const fracao = s => { const [a, b] = s.split('/').map(Number); return a * 1920 / b; };
const nominal = ts => ts[0] * 1920 / ts[1];

// ---------- Leitura ----------
function lerPartitura(texto) {
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Arquivo de partitura inválido');
  const score = doc.getElementsByTagName('Score')[0];

  const transp = {};
  for (const part of score.children) {
    if (part.tagName !== 'Part') continue;
    const chrom = Number(part.getElementsByTagName('transposeChromatic')[0]?.textContent || 0);
    for (const st of part.children) if (st.tagName === 'Staff') transp[st.getAttribute('id')] = chrom;
  }

  const brutas = [];
  let linhas = 1, fimIntro = null, marcaIntro = false;
  const respiros = [];
  const pautas = [...score.children].filter(e => e.tagName === 'Staff');
  pautas.slice(0, 2).forEach((st, si) => {
    const chrom = transp[st.getAttribute('id')] || 0;
    let ts = [4, 4], tom = 0, clave = si === 0 ? 'treble' : 'bass', inicio = 0;
    const tuplets = {};
    [...st.children].filter(e => e.tagName === 'Measure').forEach((m, mi) => {
      const md = brutas[mi] || (brutas[mi] = { eventos: [[], []], claves: [null, null], fim: [] });
      let cursor = inicio, proxTs = null;
      for (const el of m.children) {
        switch (el.tagName) {
          // uma fórmula depois das notas (aviso no fim do compasso) só vale a partir do próximo compasso
          case 'TimeSig': if (cursor > inicio) { proxTs = [Number(txtFilho(el, 'sigN')), Number(txtFilho(el, 'sigD'))]; break; } ts = [Number(txtFilho(el, 'sigN')), Number(txtFilho(el, 'sigD'))]; if (si === 0) md.mudaCompasso = true; break;
          case 'KeySig': tom = Number(txtFilho(el, 'accidental') || 0); if (si === 0) md.mudaTom = true; break;
          case 'Clef': clave = CLAVES[txtFilho(el, 'transposingClefType') || txtFilho(el, 'concertClefType')] || clave; md.claves[si] = clave; break;
          case 'startRepeat': if (si === 0) md.inicioRepeticao = true; break;
          case 'endRepeat': if (si === 0) md.fimRepeticao = Number(el.textContent) || 2; break;
          case 'Volta': if (si === 0) {
            const rotulo = el.getElementsByTagName('text')[0]?.textContent.trim() || txtFilho(el, 'endings') || '';
            const finais = (rotulo.match(/\d+/g) || (txtFilho(el, 'endings') || '1').match(/\d+/g)).map(Number);
            md.volta = { id: el.getAttribute('id'), rotulo, finais };
          } break;
          case 'endSpanner': if (si === 0) md.fim.push(el.getAttribute('id')); break;
          // "*" marca o fim da introdução (na nota logo depois do sinal)
          case 'StaffText': if (si === 0 && fimIntro === null && el.getElementsByTagName('text')[0]?.textContent.trim() === '*') marcaIntro = true; break;
          case 'Breath': if (si === 0) respiros.push(cursor); break;
          case 'tick': cursor = Number(el.textContent); break;
          case 'BarLine':
            if (txtFilho(el, 'visible') === '0') md.barraInvisivel = true;
            else if (si === 0) md.barra = txtFilho(el, 'subtype');
            break;
          case 'Tuplet': tuplets[el.getAttribute('id')] = { normal: Number(txtFilho(el, 'normalNotes')), real: Number(txtFilho(el, 'actualNotes')) }; break;
          case 'Chord': case 'Rest': {
            const tipo = txtFilho(el, 'durationType');
            const pontos = Number(txtFilho(el, 'dots') || 0);
            const tupId = txtFilho(el, 'Tuplet');
            const tup = tupId ? tuplets[tupId] : null;
            // <duration> diz a duração real quando ela não é a da figura (pausas que completam o compasso).
            // O MuseScore 2 grava como atributos (<duration z="5" n="8"/>) ou como texto ("5/8").
            const durEl = filho(el, 'duration');
            const durReal = !durEl ? null : durEl.getAttribute('z') ? Number(durEl.getAttribute('z')) * 1920 / Number(durEl.getAttribute('n'))
              : durEl.textContent.trim() ? fracao(durEl.textContent.trim()) : null;
            let dur;
            if (durReal) dur = durReal;
            else if (tipo === 'measure') dur = m.getAttribute('len') ? fracao(m.getAttribute('len')) : nominal(ts);
            else dur = DUR[tipo] * (2 - 1 / 2 ** pontos);
            if (tup) dur = dur * tup.normal / tup.real;
            const ev = {
              voz: Number(txtFilho(el, 'track') || si * 4) % 4, tick: cursor, dur, pausa: el.tagName === 'Rest',
              tipo, pontos, tupId: tupId ? `${si}-${tupId}` : null, tup, clave,
              visivel: txtFilho(el, 'visible') !== '0', feixe: txtFilho(el, 'BeamMode') || 'auto',
              fermata: [...el.children].some(a => a.tagName === 'Articulation' && txtFilho(a, 'subtype') === 'fermata'),
              notas: [],
            };
            for (const n of el.children) {
              if (n.tagName !== 'Note') continue;
              const tpc = Number(txtFilho(n, 'tpc2') ?? txtFilho(n, 'tpc'));
              const som = Number(txtFilho(n, 'pitch'));
              ev.notas.push({ altura: som - chrom, som, tpc, liga: !!filho(n, 'Tie') });
            }
            ev.notas.sort((a, b) => a.altura - b.altura);
            if (si === 0) for (const l of el.children) if (l.tagName === 'Lyrics') {
              const no = Number(txtFilho(l, 'no') || 0);
              linhas = Math.max(linhas, no + 1);
              const nos = [...(filho(l, 'text')?.childNodes || [])].map(x => x.nodeName === 'sym' ? '\u203f' : x.textContent).join('');   // ‿ = elisão
              (ev.letra = ev.letra || [])[no] = { txt: nos.trim(), silaba: txtFilho(l, 'syllabic') || 'single' };
            }
            md.eventos[si].push(ev);
            if (marcaIntro && el.tagName === 'Chord') { fimIntro = ev.tick + ev.dur; marcaIntro = false; }
            cursor += dur;
            break;
          }
        }
      }
      if (si === 0) Object.assign(md, { ts: [...ts], tom, inicio, len: m.getAttribute('len') ? fracao(m.getAttribute('len')) : nominal(ts) });
      inicio += md.len ?? nominal(ts);
      if (proxTs) ts = proxTs;
    });
  });

  // junta compassos divididos por barra invisível (quebra de linha no meio do compasso)
  const medidas = [];
  for (const b of brutas) {
    const ant = medidas[medidas.length - 1];
    if (ant && ant.junta) {
      ant.len += b.len;
      ant.eventos[0].push(...b.eventos[0]); ant.eventos[1].push(...b.eventos[1]);
      ant.fim.push(...b.fim);
      ant.fimRepeticao = b.fimRepeticao || ant.fimRepeticao;
      ant.barra = b.barra; ant.junta = b.barraInvisivel;
      ant.volta = ant.volta || b.volta;
    } else {
      medidas.push({ ...b, junta: b.barraInvisivel });
    }
  }

  // vozes do coral em cada nota: 0 soprano e 1 contralto (pauta de cima), 2 tenor e 3 baixo (pauta de baixo).
  // Decidido nota a nota, pelo que a outra voz escrita da pauta faz no mesmo instante (muitos compassos têm
  // duas vozes só num trecho, e acordes no resto):
  // - se a outra voz tem nota soando, cada voz é uma parte (a de número menor é a de cima);
  // - se a outra voz tem pausa visível, a nota é só desta voz;
  // - senão, num acorde a nota de cima é a parte de cima e a de baixo a parte de baixo, e uma nota sozinha
  //   (uníssono) vale para as duas partes.
  for (const M of medidas) for (let si = 0; si < 2; si++) {
    const evs = M.eventos[si];
    const cima = si * 2, baixo = si * 2 + 1;
    for (const ev of evs) {
      if (ev.pausa) continue;
      const naHora = evs.filter(o => o !== ev && o.voz !== ev.voz && o.tick <= ev.tick + 1 && ev.tick < o.tick + o.dur - 1);
      const outra = naHora.find(o => !o.pausa) || naHora.find(o => o.pausa && o.visivel);
      const k = ev.notas.length;
      ev.notas.forEach((n, i) => {
        if (outra && (!outra.pausa || k === 1)) n.partes = [ev.voz < outra.voz ? cima : baixo];
        else if (k > 1) n.partes = [i === 0 ? baixo : cima];
        else n.partes = [cima, baixo];
      });
    }
  }

  // casas (voltas): da medida onde começa até a anterior à que tem o endSpanner
  medidas.forEach((m, i) => {
    if (!m.volta || m.volta.inicioEm !== undefined) return;
    let fim = i;
    for (let j = i + 1; j < medidas.length; j++) if (medidas[j].fim.includes(m.volta.id)) { fim = j - 1; break; }
    const v = m.volta;
    for (let j = i; j <= Math.max(i, fim); j++) {
      medidas[j].volta = { ...v, inicioEm: i, primeira: j === i, ultima: j === Math.max(i, fim) };
    }
  });

  // posição dentro do compasso no começo de cada medida (anacruse e compassos incompletos)
  const posicoes = seq => {
    let pos = 0;
    seq.forEach((s, k) => {
      const m = medidas[s.m], nom = nominal(m.ts);
      if (s.m === 0 && m.len < nom) pos = nom - m.len;   // anacruse (no começo de cada estrofe)
      else if (m.len >= nom || m.mudaCompasso && k > 0) pos = 0;
      s.pos0 = pos % nom;
      pos = (s.pos0 + m.len) % nom;
    });
  };
  const ordemEscrita = medidas.map((_, i) => ({ m: i }));
  posicoes(ordemEscrita);
  ordemEscrita.forEach(s => { medidas[s.m].pos0 = s.pos0; });

  let seq = montarSequencia(medidas);
  const temCasas = medidas.some(m => m.volta);
  if (!temCasas && linhas > 1) {
    const uma = seq, dur = uma.reduce((a, s) => a + medidas[s.m].len, 0);
    seq = [];
    for (let e = 1; e <= linhas; e++) for (const s of uma) seq.push({ m: s.m, inicio: s.inicio + (e - 1) * dur, estrofe: e });
  }
  const estrofes = Math.max(...seq.map(s => s.estrofe));
  posicoes(seq);
  const total = seq.length ? seq[seq.length - 1].inicio + medidas[seq[seq.length - 1].m].len : 0;

  // fim da introdução: até o "*"; sem ele, até a primeira respiração depois de 2 compassos (ou 4 compassos)
  if (fimIntro === null) {
    const minimo = (medidas[0]?.len || 0) + nominal(medidas[0]?.ts || [4, 4]);
    fimIntro = respiros.find(r => r >= minimo) ?? Math.min(medidas.reduce((a, m) => a + m.len, 0), medidas[0].len + 3 * nominal(medidas[0].ts));
  }
  const sIntro = seq.find(s => { const M = medidas[s.m]; return fimIntro > M.inicio && fimIntro <= M.inicio + M.len; }) || seq[seq.length - 1];
  const fimIntroExec = sIntro.inicio + (fimIntro - medidas[sIntro.m].inicio);

  return { medidas, seq, total, estrofes, fimIntro: fimIntroExec, notas: notasExecucao(medidas, seq) };
}

// Notas na ordem de execução (som real), com as ligaduras de prolongamento somadas
function notasExecucao(medidas, seq) {
  const evs = [];
  for (const s of seq) {
    const M = medidas[s.m];
    for (let si = 0; si < 2; si++) for (const ev of M.eventos[si]) {
      if (ev.pausa || ev.tick >= M.inicio + M.len - 1) continue;
      evs.push({ t: s.inicio + ev.tick - M.inicio, ev, chave: `${si}-${ev.voz}` });
    }
  }
  evs.sort((a, b) => a.t - b.t);
  const notas = [], pendente = {};
  for (const { t, ev, chave } of evs) {
    for (const n of ev.notas) {
      const k = `${chave}-${n.som}`, ant = pendente[k];
      if (ant && Math.abs(ant.t + ant.dur - t) < 2) {
        ant.dur += ev.dur;
        if (!n.liga) delete pendente[k];
        continue;
      }
      const nota = { t, dur: ev.dur, som: n.som, tpc: n.tpc, partes: n.partes };
      notas.push(nota);
      if (n.liga) pendente[k] = nota; else delete pendente[k];
    }
  }
  return notas;
}

// Ordem de execução com repetições e casas (1ª, 2ª... vez)
function montarSequencia(ms) {
  const seq = [];
  let i = 0, passo = 1, inicioSecao = 0, voltou = -1, t = 0, guarda = 0;
  while (i < ms.length && guarda++ < 5000) {
    const m = ms[i];
    if (m.inicioRepeticao && i !== voltou) { inicioSecao = i; passo = 1; }
    voltou = -1;
    if (m.volta && !m.volta.finais.includes(passo)) { i++; continue; }
    seq.push({ m: i, inicio: t, estrofe: passo });
    t += m.len;
    if (m.fimRepeticao) {
      let maxCasa = 0;
      for (let j = inicioSecao; j < ms.length; j++) {
        if (j > i && ms[j].inicioRepeticao) break;
        if (ms[j].volta) maxCasa = Math.max(maxCasa, ...ms[j].volta.finais);
      }
      if (passo < Math.max(m.fimRepeticao, maxCasa)) { passo++; voltou = inicioSecao; i = inicioSecao; continue; }
    }
    i++;
  }
  return seq;
}
