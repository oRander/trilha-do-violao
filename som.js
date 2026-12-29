// Som: órgão sintetizado (introdução e acompanhamento), violão por Karplus-Strong (o que você acerta),
// cliques de contagem, e o ouvido: ataque da corda, notas e acordes pelo microfone.

let audio = null, saidaOrgao = null, saidaViolao = null;
const nosAtivos = new Set();

function obterAudio() {
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
  if (!saidaOrgao) {
    // um pouco de "sala": eco curto e suave
    const atraso = audio.createDelay(), volta = audio.createGain(), filtro = audio.createBiquadFilter();
    atraso.delayTime.value = 0.09; volta.gain.value = 0.22; filtro.type = 'lowpass'; filtro.frequency.value = 2200;
    saidaOrgao = audio.createGain();
    saidaOrgao.gain.value = volumeOrgao;
    saidaOrgao.connect(audio.destination);
    saidaOrgao.connect(atraso); atraso.connect(filtro).connect(volta).connect(atraso);
    volta.connect(audio.destination);
    // caixa do violão: duas ressonâncias do tampo e um limitador para os acordes cheios
    saidaViolao = audio.createGain(); saidaViolao.gain.value = 0.9;
    const ar = audio.createBiquadFilter(), tampo = audio.createBiquadFilter(), limite = audio.createDynamicsCompressor();
    ar.type = 'peaking'; ar.frequency.value = 105; ar.Q.value = 1.2; ar.gain.value = 4;
    tampo.type = 'peaking'; tampo.frequency.value = 210; tampo.Q.value = 1.4; tampo.gain.value = 3;
    limite.threshold.value = -10; limite.ratio.value = 6;
    saidaViolao.connect(ar).connect(tampo).connect(limite).connect(audio.destination);
  }
  return audio;
}
let volumeOrgao = 0.8;
let vezDoSom = 0;          // muda a cada silêncio: quem anima junto com o som sabe que deve parar
function mudarVolumeOrgao(v) { volumeOrgao = v; if (saidaOrgao) saidaOrgao.gain.value = v; }

function silenciar() {
  vezDoSom++;
  for (const o of nosAtivos) { try { o.stop(); } catch {} }
  nosAtivos.clear();
}
const freqMidi = midi => 440 * 2 ** ((midi - 69) / 12);
function guardar(o) { nosAtivos.add(o); o.onended = () => nosAtivos.delete(o); }

// órgão: registros de 8' e 4' (fundamental, oitava e alguns harmônicos), ataque e saída suaves
function tocarOrgao(midi, quando, dur, vol = 0.05) {
  obterAudio();
  quando = Math.max(quando ?? audio.currentTime, audio.currentTime);
  const f = freqMidi(midi), g = audio.createGain();
  g.connect(saidaOrgao);
  g.gain.setValueAtTime(0, quando);
  g.gain.linearRampToValueAtTime(vol, quando + 0.03);
  g.gain.setValueAtTime(vol, quando + Math.max(0.04, dur - 0.05));
  g.gain.linearRampToValueAtTime(0, quando + dur + 0.12);
  for (const [h, a, dt] of [[1, 1, 0], [2, 0.45, 1.5], [3, 0.18, 0], [4, 0.12, -1], [6, 0.05, 0]]) {
    const o = audio.createOscillator(), ga = audio.createGain();
    o.frequency.value = f * h; o.detune.value = dt; ga.gain.value = a;
    o.connect(ga).connect(g);
    o.start(quando); o.stop(quando + dur + 0.2);
    guardar(o);
  }
}

// Corda dedilhada (Karplus-Strong): o puxão da corda dá voltas numa linha de atraso com um filtro que
// abafa os agudos. A volta tem que durar exatamente um período: a parte inteira fica na linha, meia
// amostra é do filtro e a fração que falta vem de um passa-tudo. Sem isso, as notas agudas desafinam.
function ondaCorda(freq, taxa, dur, { brilho = 0.55, toque = 0.17 } = {}) {
  const S = 0.5 - 0.32 * brilho * Math.min(1, freq / 330);       // peso da amostra anterior no filtro
  const w = 2 * Math.PI * freq / taxa;
  const atrasoFiltro = Math.atan2(S * Math.sin(w), 1 - S + S * Math.cos(w)) / w;
  const periodo = taxa / freq - atrasoFiltro;
  let N = Math.floor(periodo), frac = periodo - N;
  if (frac < 0.2) { N--; frac++; }
  const C = Math.sin((1 - frac) * w / 2) / Math.sin((1 + frac) * w / 2);
  const t60 = Math.max(1.6, 6.5 - freq / 130);                    // os bordões soam por mais tempo
  const perda = 10 ** (-3 / (freq * t60));
  // a corda puxada: um degrau no lugar do dedo (harmônicos de uma corda de verdade) e um pouco de ruído da unha
  const linha = new Float32Array(N), d = Math.max(1, Math.round(N * toque));
  let p = 0, media = 0;
  for (let i = 0; i < N; i++) {
    p += (Math.random() * 2 - 1 - p) * (0.35 + 0.5 * brilho);
    linha[i] = (i < d ? 1 - d / N : -d / N) + p * 0.35; media += linha[i];
  }
  for (let i = 0; i < N; i++) linha[i] -= media / N;
  const n = Math.floor(dur * taxa), out = new Float32Array(n);
  let k = 0, xAnt = 0, apX = 0, apY = 0, pico = 1e-9;
  for (let i = 0; i < n; i++) {
    const x = linha[k];
    out[i] = x; if (i < taxa * 0.1) pico = Math.max(pico, Math.abs(x));
    const y = ((1 - S) * x + S * xAnt) * perda; xAnt = x;
    const z = C * y + apX - C * apY; apX = y; apY = z;
    linha[k] = z; if (++k === N) k = 0;
  }
  const saida = Math.min(n, Math.floor(taxa * 0.05));
  for (let i = 0; i < n; i++) out[i] *= 0.9 / pico * (i > n - saida ? (n - i) / saida : 1);
  return out;
}
const cordasProntas = new Map();
function bufferCorda(midi) {
  const k = midi + '@' + audio.sampleRate;
  if (!cordasProntas.has(k)) {
    const o = ondaCorda(freqMidi(midi), audio.sampleRate, 3.2), b = audio.createBuffer(1, o.length, audio.sampleRate);
    b.copyToChannel(o, 0); cordasProntas.set(k, b);
  }
  return cordasProntas.get(k);
}
function tocarViolao(midi, quando, dur = 2, vol = 0.4) {
  obterAudio();
  quando = Math.max(quando ?? audio.currentTime, audio.currentTime);
  const f = audio.createBufferSource(), g = audio.createGain();
  f.buffer = bufferCorda(midi);
  g.gain.setValueAtTime(vol, quando);
  g.gain.setValueAtTime(vol, quando + dur);
  g.gain.exponentialRampToValueAtTime(0.0005, quando + dur + 0.25);
  f.connect(g).connect(saidaViolao);
  f.start(quando); f.stop(quando + dur + 0.3);
  guardar(f);
}
// batida para baixo: uma corda logo depois da outra
function tocarBatida(midis, quando, dur = 2.4, vol = 0.24) {
  obterAudio();
  const t = Math.max(quando ?? audio.currentTime, audio.currentTime);
  midis.filter(m => m !== null).forEach((m, i) => tocarViolao(m, t + i * 0.014, dur, vol));
}

// batida do ritmo: para baixo, todas as cordas do grave ao agudo; para cima, só as agudas, ao contrário e mais leve
function tocarRitmo(midis, quando, paraBaixo, forte, dur, durBaixo) {
  obterAudio();
  const t = Math.max(quando ?? audio.currentTime, audio.currentTime);
  let k = 0;
  for (const i of paraBaixo ? [0, 1, 2, 3, 4, 5] : [5, 4, 3, 2])
    if (midis[i] !== null) tocarViolao(midis[i], t + k++ * (paraBaixo ? 0.011 : 0.008), paraBaixo && i < 2 ? durBaixo : dur, forte ? 0.25 : paraBaixo ? 0.2 : 0.15);
}

function somClique(forte, quando) {
  obterAudio();
  quando = Math.max(quando ?? audio.currentTime, audio.currentTime);
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = forte ? 1500 : 1000;
  g.gain.setValueAtTime(0.3, quando);
  g.gain.exponentialRampToValueAtTime(0.0001, quando + 0.06);
  o.connect(g).connect(audio.destination);
  o.start(quando); o.stop(quando + 0.08);
  guardar(o);
}

// atraso entre agendar um som e ele ser ouvido: o que o navegador informa mais o que a pessoa mediu (fone Bluetooth)
let atrasoMedido = 0;
const latenciaInformada = () => audio ? (audio.outputLatency || 0) + (audio.baseLatency || 0) : 0;
const latenciaSaida = () => latenciaInformada() + atrasoMedido;

// ---------- Microfone ----------
// ruido: nível do fundo (silêncio), medido sem parar; nivel: volume atual; limiar: a partir de onde é nota
const TAM = 16384;                // memória do microfone: uns 0,35 s
const mic = { ligado: false, leve: false, stream: null, analisador: null, buf: new Float32Array(TAM), ultimos: [], fMin: 60, fMax: 1400,
  ruido: 0.002, nivel: 0, limiar: 0.003, lidoEm: null, sobra: 0, espectro: null, fluxos: [], ultimoToque: -1 };

async function ligarMicrofone() {
  if (mic.ligado) return true;
  try {
    const a = obterAudio();
    mic.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const fonte = a.createMediaStreamSource(mic.stream);
    mic.analisador = a.createAnalyser();
    mic.analisador.fftSize = TAM;
    fonte.connect(mic.analisador);
  } catch (err) {
    console.error(err);
    desligarMicrofone();
    return false;
  }
  zerarOuvido();
  mic.ligado = true;
  return true;
}
function zerarOuvido() { Object.assign(mic, { ultimos: [], ruido: 0.002, nivel: 0, lidoEm: null, sobra: 0, espectro: null, fluxos: [], ultimoToque: -1 }); }
function desligarMicrofone() {
  mic.stream?.getTracks().forEach(t => t.stop());
  Object.assign(mic, { ligado: false, stream: null, analisador: null });
}

// guarda as amostras mais novas e mede o volume e o fundo
function lerAmostras() {
  if (!mic.ligado) return false;
  mic.analisador.getFloatTimeDomainData(mic.buf);
  let s = 0;
  for (let i = TAM - 2048; i < TAM; i++) s += mic.buf[i] * mic.buf[i];
  mic.nivel = Math.sqrt(s / 2048);
  // o fundo cai rápido para o mínimo e sobe devagar, sem confundir corda soando com ruído
  if (mic.nivel < mic.ruido) mic.ruido = mic.nivel;
  else if (mic.nivel < mic.ruido * 4) mic.ruido = Math.min(0.02, mic.ruido + (mic.nivel - mic.ruido) * 0.002);
  mic.limiar = Math.max(0.0006, mic.ruido * 3);
  return true;
}

// ---------- FFT ----------
const tabelas = {};
function tabelaFFT(n) {
  if (tabelas[n]) return tabelas[n];
  const cos = new Float32Array(n / 2), sen = new Float32Array(n / 2), inv = new Uint32Array(n), bits = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sen[i] = Math.sin(2 * Math.PI * i / n); }
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); inv[i] = r; }
  return tabelas[n] = { cos, sen, inv, re: new Float32Array(n), im: new Float32Array(n), janela: {} };
}
// amplitude de cada frequência num trecho (janela de Hann, completado com zeros até n)
function espectro(buf, ini, tam, n) {
  const T = tabelaFFT(n), { cos, sen, inv, re, im } = T;
  const jan = T.janela[tam] || (T.janela[tam] = Float32Array.from({ length: tam }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / tam)));
  re.fill(0); im.fill(0);
  for (let i = 0; i < tam; i++) re[inv[i]] = (buf[ini + i] || 0) * jan[i];
  for (let t = 2; t <= n; t <<= 1) {
    const m = t >> 1, passo = n / t;
    for (let i = 0; i < n; i += t) for (let j = 0, k = 0; j < m; j++, k += passo) {
      const a = i + j, b = a + m, xr = re[b] * cos[k] + im[b] * sen[k], xi = im[b] * cos[k] - re[b] * sen[k];
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
  const out = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) out[i] = Math.hypot(re[i], im[i]) * 4 / tam;
  return out;
}

// ---------- Ataque da corda ----------
// Compara pedacinhos seguidos do som: um toque novo faz subir de repente muitas frequências ao mesmo tempo,
// mesmo com outras cordas ainda soando. Devolve os toques novos desde a última leitura.
const PULO = 512, JANELA_ATAQUE = 1024, SEPARACAO = 0.1;   // toques a menos de 0,1 s são a mesma batida
function escutarToques() {
  if (!lerAmostras()) return [];
  const taxa = audio.sampleRate, agora = audio.currentTime, novos = [];
  const passadas = mic.lidoEm === null ? 0 : (agora - mic.lidoEm) * taxa + mic.sobra;
  mic.lidoEm = agora;
  const pulos = Math.min(Math.floor(passadas / PULO), Math.floor((TAM - JANELA_ATAQUE) / PULO) - 18);
  mic.sobra = passadas >= PULO * (pulos + 1) ? 0 : passadas - pulos * PULO;
  const k0 = Math.max(2, Math.round(90 * JANELA_ATAQUE / taxa)), k1 = Math.round(5500 * JANELA_ATAQUE / taxa);
  const ref = Math.max(0.00025, mic.ruido * 0.45);
  for (let h = pulos - 1; h >= 0; h--) {
    const fim = TAM - Math.round(mic.sobra) - h * PULO;
    const mag = espectro(mic.buf, fim - JANELA_ATAQUE, JANELA_ATAQUE, JANELA_ATAQUE);
    const L = mag.map(v => Math.log(1 + v / ref));
    const A = mic.espectro;
    mic.espectro = [L, A?.[0]];
    if (!A) continue;
    let fluxo = 0;
    for (let k = k0; k < k1; k++) {
      // contra o maior dos vizinhos antes: um vibrato ou batimento não conta como toque
      let m = Math.max(A[0][k - 1], A[0][k], A[0][k + 1]);
      if (A[1]) m = Math.max(m, A[1][k]);
      if (L[k] > m) fluxo += L[k] - m;
    }
    fluxo /= k1 - k0;
    const ord = [...mic.fluxos].sort((a, b) => a - b), med = ord[ord.length >> 1] || 0;
    mic.fluxos.push(fluxo); if (mic.fluxos.length > 45) mic.fluxos.shift();
    const t = agora - (TAM - fim + PULO * 0.75) / taxa;
    // no ritmo a batida para cima é leve e vem colada na anterior: a escuta fica mais sensível
    const corte = mic.leve ? 0.08 + (ord[Math.floor(ord.length * 0.3)] || 0) * 1.5 : 0.16 + med * 2.2;
    if (fluxo > corte && mic.nivel > mic.limiar && t - mic.ultimoToque > SEPARACAO) {
      mic.ultimoToque = t;
      novos.push({ t, antes: {}, depois: {} });
      const T = novos[novos.length - 1], i0 = indiceDe(t) - Math.round(0.006 * taxa);
      for (const tam of [4096, 8192]) T.antes[tam] = espectro(mic.buf, Math.max(0, i0 - tam), tam, TAM);
    }
  }
  return novos;
}
const indiceDe = t => TAM - Math.round((audio.currentTime - t) * audio.sampleRate);

// espectro depois do toque; null enquanto não passou tempo suficiente
function depoisDoToque(T, tam) {
  if (!T.depois[tam]) {
    const ini = indiceDe(T.t) + Math.round(0.012 * audio.sampleRate);
    if (ini + tam > TAM) return null;
    T.depois[tam] = espectro(mic.buf, Math.max(0, ini), tam, TAM);
  }
  return T.depois[tam];
}

// maior amplitude perto de uma frequência (até uns 40 cents)
function picoEm(mag, f) {
  const b = f * TAM / audio.sampleRate, larg = Math.max(1, b * 0.023);
  let m = 0;
  for (let k = Math.max(1, Math.round(b - larg)); k <= Math.round(b + larg) && k < mag.length; k++) if (mag[k] > m) m = mag[k];
  return m;
}
const PESOS = [1, 0.8, 0.6, 0.45, 0.35];
function forcaDaNota(mag, m) {
  let s = 0;
  for (let h = 1; h <= 5; h++) s += PESOS[h - 1] * Math.sqrt(picoEm(mag, freqMidi(m) * h));
  return s;
}

// Que nota nasceu neste toque? Olha só o que cresceu em relação ao som de antes, então as cordas que já
// estavam soando não atrapalham. Devolve a força de cada nota, ou null se ainda é cedo.
function notasDoToque(T, tam) {
  T.notas = T.notas || {};
  if (T.notas[tam]) return T.notas[tam];
  const d = depoisDoToque(T, tam);
  if (!d) return null;
  const a = T.antes[tam], novo = d.map((v, i) => Math.max(0, v - a[i] * 0.95));
  const forcas = new Float32Array(100);
  let maior = 0, qual = 0;
  for (let m = 38; m <= 84; m++) {
    forcas[m] = forcaDaNota(novo, m);
    if (forcas[m] > maior) { maior = forcas[m]; qual = m; }
  }
  return T.notas[tam] = { forcas, maior, qual, novo };
}
// os harmônicos da própria nota (oitava, quinta da oitava...) parecem notas mais agudas; não contam contra ela
const PARENTES = new Set([12, 19, 24, 28, 31, 34, 36, 38, 40, 42, 43]);
function toqueTemNota(T, m, tam) {
  const N = notasDoToque(T, tam);
  if (!N) return null;
  const f = N.forcas;
  let rival = 0;
  for (let k = 38; k <= 84; k++) if (!PARENTES.has(k - m) && f[k] > rival) rival = f[k];
  if (N.maior < 0.02 || f[m] < rival * 0.8 || f[m] < f[m - 1] || f[m] < f[m + 1]) return false;
  // a fundamental tem que estar lá de verdade, senão o que soou foi a oitava. O microfone do celular quase não
  // pega os graves: aí valem o 2º e o 3º harmônicos juntos (a oitava não tem o 3º)
  const h = [1, 2, 3, 4, 5].map(k => picoEm(N.novo, freqMidi(m) * k)), maior = Math.max(...h);
  return h[0] >= maior * 0.12 || (h[1] >= maior * 0.12 && h[2] >= maior * 0.12);
}

// ---------- Acorde ouvido (croma) ----------
// Junta tudo o que soa em 12 notas e compara com o desenho de cada acorde.
function cromaDoToque(T) {
  if (T.croma) return T.croma;
  const d = depoisDoToque(T, 8192);
  if (!d) return null;
  const c = new Float32Array(12), hz = audio.sampleRate / TAM;
  let maior = 0;
  for (let k = Math.ceil(75 / hz); k < 1050 / hz; k++) maior = Math.max(maior, d[k]);
  for (let k = Math.ceil(75 / hz); k < 1050 / hz; k++) {
    if (d[k] < d[k - 1] || d[k] <= d[k + 1] || d[k] < maior * 0.03) continue;      // só os picos
    const m = 69 + 12 * Math.log2(k * hz / 440), r = Math.round(m), dif = Math.abs(m - r);
    c[((r % 12) + 12) % 12] += d[k] ** 0.6 * (1 - dif) * (k * hz > 600 ? 0.6 : 1);
  }
  return T.croma = c;
}
function modeloCroma(midis) {
  const c = new Float32Array(12);
  for (const m of midis) if (m !== null) for (let h = 1; h <= 5; h++) {
    const f = freqMidi(m) * h; if (f > 1050) break;
    c[(Math.round(m + 12 * Math.log2(h)) % 12 + 12) % 12] += (0.6 ** (h - 1)) ** 0.6 * (f > 600 ? 0.6 : 1);
  }
  return c;
}
function semelhanca(a, b) {
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < 12; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}
let modelos = null;
function acordeOuvido(T) {            // o acorde mais parecido com o que soou
  if (T.acorde) return T.acorde;
  const c = cromaDoToque(T); if (!c) return null;
  modelos = modelos || TIPOS.flatMap(tipo => [...Array(12).keys()].map(raiz => ({ raiz, tipo, croma: modeloCroma(notasDaForma(formaDe(raiz, tipo))) })));
  let melhor = null, s = -1;
  for (const m of modelos) { const v = semelhanca(c, m.croma); if (v > s) { s = v; melhor = m; } }
  return T.acorde = { raiz: melhor.raiz, tipo: melhor.tipo, s };
}
// midis: as notas que o desenho deve soar; raiz e tipo do acorde que soa
function toqueTemAcorde(T, midis, raiz, tipo) {
  const o = acordeOuvido(T); if (!o) return null;
  const s = semelhanca(T.croma, modeloCroma(midis));
  const mesmo = o.raiz === raiz && (o.tipo === tipo || (o.tipo !== 'm' && tipo !== 'm'));
  return s >= 0.72 && (mesmo || s >= o.s - 0.035);
}

// ---------- Altura contínua (afinador e teste do microfone) ----------
// { midi (com fração), forca } ou null. Função de diferença normalizada (NSDF, método de McLeod).
function lerAltura() {
  if (!lerAmostras()) return null;
  const f = detectarFrequencia(mic.buf.subarray(TAM - 4096), audio.sampleRate, mic.fMin, mic.fMax, mic.limiar);
  if (!f) { mic.ultimos = []; return null; }
  const m = 69 + 12 * Math.log2(f.freq / 440);
  mic.ultimos.push(m); if (mic.ultimos.length > 5) mic.ultimos.shift();
  const med = [...mic.ultimos].sort((a, b) => a - b)[Math.floor(mic.ultimos.length / 2)];
  return { midi: med, forca: f.rms };
}
function detectarFrequencia(buf, taxa, fMin, fMax, limiar = 0.008) {
  const fator = Math.max(1, Math.min(4, Math.floor(taxa / (fMax * 20))));
  const n = Math.floor(buf.length / fator), x = new Float32Array(n);
  let rms = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < fator; k++) s += buf[i * fator + k];
    x[i] = s / fator; rms += x[i] * x[i];
  }
  rms = Math.sqrt(rms / n);
  if (rms < limiar) return null;
  const tx = taxa / fator;
  const lagMin = Math.max(2, Math.floor(tx / fMax)), lagMax = Math.min(Math.floor(n / 2) - 2, Math.ceil(tx / fMin));
  const W = n - lagMax - 2;
  const nsdf = new Float32Array(lagMax + 2);
  for (let lag = lagMin - 1; lag <= lagMax + 1; lag++) {
    let ac = 0, en = 0;
    for (let j = 0; j < W; j++) { const a = x[j], b = x[j + lag]; ac += a * b; en += a * a + b * b; }
    nsdf[lag] = en ? 2 * ac / en : 0;
  }
  let maior = 0;
  const picos = [];
  for (let lag = lagMin; lag <= lagMax; lag++) {
    if (nsdf[lag] > 0 && nsdf[lag] >= nsdf[lag - 1] && nsdf[lag] > nsdf[lag + 1]) {
      picos.push(lag); maior = Math.max(maior, nsdf[lag]);
    }
  }
  if (maior < 0.7) return null;
  const pos = picos.find(l => nsdf[l] >= 0.9 * maior);
  const a = nsdf[pos - 1], b = nsdf[pos], c = nsdf[pos + 1], den = a - 2 * b + c;
  const ajuste = den ? 0.5 * (a - c) / den : 0;
  return { freq: tx / (pos + ajuste), rms };
}
