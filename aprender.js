// Aprender: uma trilha de lições para quem nunca estudou as notas do violão. Cada lição explica uma coisa,
// com o desenho do braço e o som, e termina com uma prática: um quiz aqui mesmo ou um exercício do
// Treino do braço. A lição fica concluída com 75% no quiz ou 2 estrelas no exercício.

// ---------- Ajudas ----------
const nomeNota = (pc, tom = 4) => nomePorExtenso(nomeRaiz(pc, tom));
const NATURAIS_PT = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'];
const LETRAS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const PC_NATURAL = [0, 2, 4, 5, 7, 9, 11];
const ORDINAL_CORDA = i => `${6 - i}ª`;
const ao = arr => arr[Math.floor(Math.random() * arr.length)];
const embaralhar = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ouvir = (txt, notas) => `<button class="ouvir" data-som="${notas.join(' ')}">▶ ${txt}</button>`;
const ouvirAcorde = cifra => `<button class="ouvir" data-acorde="${cifra}">▶ ouvir ${cifra}</button>`;
const marcasNotas = (cordas, ate, serve) => cordas.flatMap(c => [...Array(ate + 1).keys()]
  .filter(f => serve(mod12(CORDAS[c] + f), f, c)).map(f => ({ corda: c, casa: f, txt: nomeNota(mod12(CORDAS[c] + f)) })));
const ehNatural = pc => PC_NATURAL.includes(pc);

// ---------- Perguntas dos quizzes ----------
// cada gerador devolve { p: pergunta, certa, erradas: [...], explica }
const Q = {
  depois: () => { const i = Math.floor(Math.random() * 7), c = NATURAIS_PT[(i + 1) % 7];
    return { p: `Qual nota vem depois de <b>${NATURAIS_PT[i]}</b>?`, certa: c, erradas: embaralhar(NATURAIS_PT.filter(n => n !== c && n !== NATURAIS_PT[i])).slice(0, 3),
      explica: `Dó, Ré, Mi, Fá, Sol, Lá, Si${i === 6 ? ', e depois do Si recomeça no Dó' : ''}.` }; },
  antes: () => { const i = Math.floor(Math.random() * 7), c = NATURAIS_PT[(i + 6) % 7];
    return { p: `Qual nota vem antes de <b>${NATURAIS_PT[i]}</b>?`, certa: c, erradas: embaralhar(NATURAIS_PT.filter(n => n !== c && n !== NATURAIS_PT[i])).slice(0, 3),
      explica: `Descendo: Si, Lá, Sol, Fá, Mi, Ré, Dó${i === 0 ? ', e antes do Dó vem o Si' : ''}.` }; },
  quantas: () => ({ p: 'Quantas são as notas naturais?', certa: '7', erradas: ['5', '8', '12'], explica: 'São sete: Dó, Ré, Mi, Fá, Sol, Lá e Si. Depois elas se repetem, mais agudas.' }),
  cifraDe: () => { const i = Math.floor(Math.random() * 7);
    return { p: `Qual é a cifra (a letra) da nota <b>${NATURAIS_PT[i]}</b>?`, certa: LETRAS[i], erradas: embaralhar(LETRAS.filter((_, k) => k !== i)).slice(0, 3),
      explica: `${NATURAIS_PT[i]} = ${LETRAS[i]}. A cifra começa no Lá: A = Lá, B = Si, C = Dó, D = Ré, E = Mi, F = Fá, G = Sol.` }; },
  notaDe: () => { const i = Math.floor(Math.random() * 7);
    return { p: `A cifra <b>${LETRAS[i]}</b> é qual nota?`, certa: NATURAIS_PT[i], erradas: embaralhar(NATURAIS_PT.filter((_, k) => k !== i)).slice(0, 3),
      explica: `${LETRAS[i]} = ${NATURAIS_PT[i]}. Lembre: A é Lá, e o resto segue o alfabeto.` }; },
  casaSobe: () => ({ p: 'Na mesma corda, passar para a casa seguinte sobe quanto?', certa: 'Meio tom (um semitom)', erradas: ['Um tom', 'Uma nota inteira, sempre', 'Uma oitava'],
    explica: 'Cada casa é meio tom. Duas casas fazem um tom.' }),
  semNada: () => { const [a, b] = ao([['Mi', 'Fá'], ['Si', 'Dó']]);
    return { p: `Existe alguma nota entre <b>${a}</b> e <b>${b}</b>?`, certa: 'Não: de um para o outro é só meio tom', erradas: [`Sim: ${a}♯`, `Sim: ${b}♭ e ${a}♯, que são diferentes`, 'Sim: duas notas'],
      explica: `Mi–Fá e Si–Dó são os dois lugares em que as notas naturais ficam a meio tom. No violão, ficam em casas vizinhas.` }; },
  comNota: () => { const i = ao([0, 1, 3, 4, 5]), a = NATURAIS_PT[i], b = NATURAIS_PT[i + 1];
    return { p: `Entre <b>${a}</b> e <b>${b}</b> existe uma nota. Qual?`, certa: `${a}♯ (ou ${b}♭)`, erradas: ['Nenhuma', NATURAIS_PT[(i + 2) % 7], `${a}♭`],
      explica: `${a} e ${b} ficam a um tom (duas casas). A casa do meio é ${a}♯, que também se chama ${b}♭.` }; },
  sobeCasas: () => { const pc = ao(PC_NATURAL), n = ao([1, 2, 3]), alvo = mod12(pc + n), certa = nomeNota(alvo);
    const erradas = embaralhar([1, 2, 3, 4, -1].map(d => nomeNota(mod12(alvo + d))).filter(x => x !== certa)).slice(0, 3);
    return { p: `Numa corda solta <b>${nomeNota(pc)}</b>, que nota fica na <b>${n}ª casa</b>?`, certa, erradas,
      explica: `Cada casa sobe meio tom: ${[...Array(n + 1).keys()].map(d => nomeNota(mod12(pc + d))).join(' → ')}.` }; },
  oitava: () => ({ p: 'Quantas casas sobe uma oitava (do Lá até o próximo Lá)?', certa: '12', erradas: ['7', '8', '10'], explica: 'São 12 semitons: as 7 naturais e as 5 do meio. Por isso a 12ª casa repete a corda solta, mais aguda.' }),
  igual: () => { const pc = ao([1, 3, 6, 8, 10]), sus = nomeNota(pc, 4), bem = nomeNota(pc, -4), [de, para] = ao([[sus, bem], [bem, sus]]);
    const erradas = embaralhar([nomeNota(mod12(pc + 1), 4), nomeNota(mod12(pc - 1), -4), nomeNota(mod12(pc + 2), -4), nomeNota(mod12(pc - 2), 4)].filter(x => x !== para && x !== de)).slice(0, 3);
    return { p: `<b>${de}</b> é a mesma nota que…`, certa: para, erradas, explica: `${sus} e ${bem} ficam na mesma casa: é o mesmo som com dois nomes.` }; },
  sustenido: () => ({ p: 'O que o sustenido (♯) faz com a nota?', certa: 'Sobe meio tom (uma casa)', erradas: ['Desce meio tom', 'Sobe um tom', 'Deixa a nota mais forte'], explica: 'Sustenido sobe meio tom; bemol (♭) desce meio tom.' }),
  bemol: () => ({ p: 'O que o bemol (♭) faz com a nota?', certa: 'Desce meio tom (uma casa)', erradas: ['Sobe meio tom', 'Desce um tom', 'Deixa a nota mais fraca'], explica: 'Bemol desce meio tom; sustenido (♯) sobe meio tom.' }),
  acima: () => { const pc = ao([0, 2, 5, 7, 9]), certa = nomeNota(pc + 1, 4);
    return { p: `Uma casa acima de <b>${nomeNota(pc)}</b> é…`, certa, erradas: embaralhar([...new Set([nomeNota(mod12(pc - 1), 4), nomeNota(mod12(pc + 2)), `${nomeNota(pc)}♭`])].filter(x => x !== certa)),
      explica: `Subir uma casa põe o sustenido: ${nomeNota(pc)} → ${certa}.` }; },
  corda: () => { const i = Math.floor(Math.random() * 6), certa = nomeCordaTrilha(i);
    return { p: `Qual é a <b>${ORDINAL_CORDA(i)} corda</b>?`, certa, erradas: embaralhar([0, 1, 2, 3, 4, 5].filter(k => k !== i).map(nomeCordaTrilha).filter(x => x !== certa)).slice(0, 3),
      explica: 'Da mais grossa para a mais fina: 6ª Mi grave, 5ª Lá, 4ª Ré, 3ª Sol, 2ª Si e 1ª Mi aguda.' }; },
  cifraAcorde: () => { const raiz = ao([0, 2, 4, 5, 7, 9, 11]), tipo = ao(['M', 'm', '7']), cif = nomeRaiz(raiz) + SUFIXO[tipo], certa = extensoAcorde(raiz, tipo);
    const outros = embaralhar(['M', 'm', '7'].flatMap(t => [raiz, mod12(raiz + 2), mod12(raiz + 5)].map(r => extensoAcorde(r, t)))).filter(x => x !== certa);
    return { p: `O acorde <b>${cif}</b> se chama…`, certa, erradas: outros.slice(0, 3), explica: `Letra sozinha é maior; "m" é menor; "7" é com sétima. ${cif} = ${certa}.` }; },
  dedo: () => { const d = ao([1, 2, 3, 4]), N = ['', 'Indicador', 'Médio', 'Anelar', 'Mínimo'];
    return { p: `No desenho do acorde, o número <b>${d}</b> é qual dedo da mão que aperta as cordas?`, certa: N[d], erradas: N.filter((n, k) => k && k !== d).concat(d === 1 ? [] : ['Polegar']).slice(0, 3),
      explica: '1 = indicador, 2 = médio, 3 = anelar, 4 = mínimo. O polegar fica atrás do braço.' }; },
  simbolo: () => ao([
    { p: 'Um <b>×</b> em cima de uma corda, no desenho do acorde, quer dizer…', certa: 'Essa corda não toca', erradas: ['Toque essa corda solta', 'Aperte com o dedo 1', 'Toque mais forte'], explica: '× = não toca. ○ (ou 0) = corda solta, sem apertar.' },
    { p: 'Um <b>○</b> em cima de uma corda, no desenho do acorde, quer dizer…', certa: 'Toque essa corda solta', erradas: ['Essa corda não toca', 'Aperte na casa 1', 'Abafe a corda'], explica: '○ = corda solta. × = não toca.' }]),
  campoGrau: () => {
    const t = ao([0, 7, 2, 9, 4, 5]), arm = armaduraMaior(t), G = [[0, 'M', 'I'], [2, 'm', 'ii'], [4, 'm', 'iii'], [5, 'M', 'IV'], [7, 'M', 'V'], [9, 'm', 'vi']];
    const nomes = G.map(([g, tp]) => nomeRaiz(t + g, arm) + SUFIXO[tp]), k = Math.floor(Math.random() * 6), tomTxt = nomePorExtenso(nomeRaiz(t, arm)) + ' maior';
    return { p: `No tom de <b>${tomTxt}</b>, qual é o acorde <b>${G[k][2]}</b>?`, certa: nomes[k], erradas: embaralhar(nomes.filter((_, i) => i !== k)).slice(0, 3),
      explica: `Em ${tomTxt}: ${G.map((g, i) => `${g[2]} = ${nomes[i]}`).join(', ')}.` }; },
  campoV7: () => {
    const t = ao([0, 7, 2, 9, 4, 5]), arm = armaduraMaior(t), certa = nomeRaiz(t + 7, arm) + '7';
    const erradas = [5, 2, 9, 4].map(g => nomeRaiz(t + g, arm) + '7').filter(x => x !== certa).slice(0, 3);
    return { p: `Qual acorde com sétima puxa de volta para <b>${nomeRaiz(t, arm)}</b>?`, certa, erradas,
      explica: `É o V7, cinco notas acima: ${certa} → ${nomeRaiz(t, arm)}. Por isso G7 vem antes do C e D7 antes do G.` }; },
  quantasAcorde: () => ({ p: 'Um acorde tem pelo menos quantas notas diferentes?', certa: '3', erradas: ['1', '2', '6'], explica: 'Um acorde junta três notas ou mais. Mesmo tocando seis cordas, algumas repetem a mesma nota.' }),
};
const nomeCordaTrilha = i => i === 0 ? 'Mi grave' : i === 5 ? 'Mi aguda' : NOMES_CORDAS[i];
const extensoAcorde = (raiz, tipo) => nomePorExtenso(nomeRaiz(raiz)) + (tipo === 'm' ? ' menor' : tipo === '7' ? ' com sétima' : ' maior');

// ---------- As lições ----------
const MODULOS = [
  { nome: 'Primeiros passos', licoes: [
    { id: 'cordas', titulo: 'O violão e as seis cordas',
      texto: `<p>O violão tem <strong>seis cordas</strong>. Elas são contadas da mais fina para a mais grossa: a <strong>1ª corda</strong> é a mais fina e a <strong>6ª</strong> é a mais grossa.</p>
        <p>Tocada sem apertar nada (corda <strong>solta</strong>), cada uma dá uma nota. Da mais grossa para a mais fina: <strong>Mi, Lá, Ré, Sol, Si, Mi</strong>. As duas pontas são Mi: a 6ª é o Mi grave e a 1ª, o Mi agudo.</p>
        <p>Para decorar, toque e escute cada uma, sempre dizendo o nome: Mi, Lá, Ré, Sol, Si, Mi.</p>`,
      sons: () => ouvir('ouvir as seis cordas, da 6ª à 1ª', CORDAS),
      figura: () => ({ casas: 4, marcas: CORDAS.map((m, i) => ({ corda: i, casa: 0, txt: NOMES_CORDAS[i] })) }),
      legenda: 'Na figura, a corda de cima é a 1ª (Mi aguda), como nas tablaturas. Segurando o violão, a 6ª fica do lado do seu rosto.',
      pratica: { ex: 'soltas' } },
    { id: 'notas', titulo: 'As sete notas',
      texto: `<p>A música usa sete notas, que se repetem sempre na mesma ordem: <strong>Dó, Ré, Mi, Fá, Sol, Lá, Si</strong>. Depois do Si vem outro Dó, mais agudo, e tudo recomeça.</p>
        <p>Essas sete são as <strong>notas naturais</strong>. A distância de um Dó até o próximo Dó se chama <strong>oitava</strong>.</p>`,
      sons: () => ouvir('ouvir Dó Ré Mi Fá Sol Lá Si Dó', [48, 50, 52, 53, 55, 57, 59, 60]) + ouvir('ouvir descendo', [60, 59, 57, 55, 53, 52, 50, 48]),
      pratica: { quiz: ['depois', 'depois', 'antes', 'antes', 'quantas', 'depois', 'antes', 'depois'] } },
    { id: 'cifras', titulo: 'Cifras: as notas em letras',
      texto: `<p>Nas cifras de música e nos acordes, as notas são escritas com letras. A conta começa no Lá:</p>
        <table class="tabela-cifra"><tr><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th><th>F</th><th>G</th></tr><tr><td>Lá</td><td>Si</td><td>Dó</td><td>Ré</td><td>Mi</td><td>Fá</td><td>Sol</td></tr></table>
        <p>Um truque: lembre só que <strong>A é Lá</strong> e siga o alfabeto. Dó, que vem depois do Si, é o C.</p>`,
      pratica: { quiz: ['cifraDe', 'notaDe', 'cifraDe', 'notaDe', 'cifraDe', 'notaDe', 'cifraDe', 'notaDe'] } },
  ] },
  { nome: 'As notas no braço', licoes: [
    { id: 'semitons', titulo: 'Casas, tons e semitons',
      texto: `<p>As <strong>casas</strong> são os espaços entre os filetes de metal do braço (os trastes). Apertando uma corda numa casa, a nota fica mais aguda.</p>
        <p>Cada casa sobe <strong>meio tom</strong> (um <strong>semitom</strong>). Duas casas fazem <strong>um tom</strong>.</p>
        <p>Entre as notas naturais quase sempre há um tom. As exceções são <strong>Mi–Fá</strong> e <strong>Si–Dó</strong>, que ficam a meio tom, em casas vizinhas. Por isso, na corda Mi, o Fá está logo na 1ª casa.</p>
        <p>Na corda Lá, por exemplo: Lá (solta), Si na 2ª casa, Dó na 3ª, Ré na 5ª, Mi na 7ª, Fá na 8ª, Sol na 10ª e Lá de novo na 12ª.</p>`,
      sons: () => ouvir('ouvir a corda Lá casa por casa', [...Array(13).keys()].map(f => 45 + f)),
      figura: () => ({ casas: 12, marcas: marcasNotas([1], 12, ehNatural) }),
      legenda: 'As notas naturais na corda Lá. As casas vazias entre elas são os sustenidos e bemóis da próxima lição.',
      pratica: { quiz: ['casaSobe', 'semNada', 'comNota', 'sobeCasas', 'semNada', 'oitava', 'comNota', 'sobeCasas'] } },
    { id: 'acidentes', titulo: 'Sustenido e bemol',
      texto: `<p>As casas entre as notas naturais também têm nome. Usamos dois sinais:</p>
        <p><strong>♯ sustenido</strong>: sobe meio tom. Uma casa acima do Dó é Dó♯.<br><strong>♭ bemol</strong>: desce meio tom. Uma casa abaixo do Ré é Ré♭.</p>
        <p>Dó♯ e Ré♭ são <strong>a mesma casa e o mesmo som</strong>, com dois nomes. Qual nome usar depende da música. Com as 7 naturais e essas 5 do meio, são 12 notas ao todo.</p>`,
      sons: () => ouvir('ouvir Dó, Dó♯, Ré', [48, 49, 50]),
      figura: () => ({ casas: 5, marcas: marcasNotas([1, 2], 5, () => true) }),
      legenda: 'Cordas Lá e Ré até a 5ª casa, com todas as notas.',
      pratica: { quiz: ['sustenido', 'bemol', 'igual', 'acima', 'igual', 'igual', 'acima', 'comNota'] } },
    { id: 'graves', titulo: 'Notas nas cordas graves',
      texto: `<p>Agora vamos achar as notas naturais nas três cordas grossas, até a 3ª casa:</p>
        <p><strong>Mi grave</strong>: Mi (solta), Fá (1ª casa), Sol (3ª)<br><strong>Lá</strong>: Lá (solta), Si (2ª), Dó (3ª)<br><strong>Ré</strong>: Ré (solta), Mi (2ª), Fá (3ª)</p>
        <p>Repare que elas seguem a ordem Mi, Fá, Sol, Lá, Si, Dó, Ré, Mi, Fá: subindo de corda, a música continua.</p>`,
      figura: () => ({ casas: 4, marcas: marcasNotas([0, 1, 2], 3, ehNatural) }),
      pratica: { ex: 'graves' } },
    { id: 'agudas', titulo: 'Notas nas cordas agudas',
      texto: `<p>Nas três cordas finas, até a 3ª casa:</p>
        <p><strong>Sol</strong>: Sol (solta), Lá (2ª casa)<br><strong>Si</strong>: Si (solta), Dó (1ª), Ré (3ª)<br><strong>Mi aguda</strong>: Mi (solta), Fá (1ª), Sol (3ª)</p>
        <p>A corda Mi aguda tem as mesmas notas da Mi grave, duas oitavas acima.</p>`,
      figura: () => ({ casas: 4, marcas: marcasNotas([3, 4, 5], 3, (pc, f, c) => ehNatural(pc) && !(c === 3 && f > 2)) }),
      pratica: { ex: 'agudas' } },
    { id: 'naturais', titulo: 'Todas as naturais juntas',
      texto: `<p>Juntando as duas lições, você tem todas as notas naturais da <strong>1ª posição</strong>, que é a mão perto da cabeça do violão, até a 3ª casa.</p>
        <p>Cada dedo cuida de uma casa: o indicador da 1ª, o médio da 2ª e o anelar da 3ª.</p>`,
      figura: () => ({ casas: 4, marcas: marcasNotas([0, 1, 2, 3, 4, 5], 3, (pc, f, c) => ehNatural(pc) && !(c === 3 && f > 2)) }),
      pratica: { ex: 'naturais' } },
    { id: 'escala', titulo: 'A escala de Dó maior',
      texto: `<p>Uma <strong>escala</strong> é a sequência das notas, uma depois da outra. A de Dó maior usa só as naturais: Dó, Ré, Mi, Fá, Sol, Lá, Si, Dó.</p>
        <p>Ela começa na 3ª casa da corda Lá e termina na 1ª casa da corda Si. Toque devagar, subindo e descendo.</p>`,
      sons: () => ouvir('ouvir a escala de Dó', [48, 50, 52, 53, 55, 57, 59, 60]),
      figura: () => ({ casas: 4, marcas: [48, 50, 52, 53, 55, 57, 59, 60].map((m, k) => { const { corda, casa } = casaDaNota(m); return { corda, casa, txt: nomeNota(mod12(m)), destaque: k === 0 || k === 7 }; }) }),
      pratica: { ex: 'esc48' } },
    { id: 'cromatica', titulo: 'Subindo casa por casa',
      texto: `<p>Agora com todas as 12 notas. Na corda Lá, suba da corda solta até a 12ª casa, uma casa de cada vez, e volte.</p>
        <p>Na 12ª casa a nota é Lá de novo, uma oitava acima. As bolinhas do braço (3ª, 5ª, 7ª, 9ª e 12ª casa) ajudam a não se perder.</p>`,
      sons: () => ouvir('ouvir', [...Array(13).keys()].map(f => 45 + f)),
      figura: () => ({ casas: 12, marcas: marcasNotas([1], 12, () => true) }),
      pratica: { ex: 'cromatica' } },
    { id: 'unissonos', titulo: 'A mesma nota em dois lugares',
      texto: `<p>A mesma nota pode estar em mais de um lugar. A <strong>5ª casa</strong> de uma corda dá a mesma nota da <strong>próxima corda solta</strong>. Na corda Sol a regra muda: é a <strong>4ª casa</strong> que dá o Si.</p>
        <p>É assim que se afina o violão de ouvido: toque a casa e a corda solta seguinte, que precisam soar iguais.</p>`,
      sons: () => ouvir('ouvir 5ª casa do Mi e Lá solta', [45, 45]),
      figura: () => ({ casas: 5, marcas: [0, 1, 2, 3, 4].flatMap(c => [{ corda: c, casa: c === 3 ? 4 : 5, txt: nomeNota(mod12(CORDAS[c + 1])), destaque: true }, { corda: c + 1, casa: 0, txt: nomeNota(mod12(CORDAS[c + 1])) }]) }),
      pratica: { ex: 'unissonos' } },
    { id: 'sustenidos', titulo: 'Sustenidos e bemóis no braço',
      texto: `<p>Por último, as notas do meio na 1ª posição. Lembre: se a natural está numa casa, o sustenido está na casa seguinte. Fá na 1ª casa da corda Mi? Então Fá♯ está na 2ª.</p>`,
      figura: () => ({ casas: 4, marcas: marcasNotas([0, 1, 2, 3, 4, 5], 4, (pc, f, c) => !ehNatural(pc) && !(c === 3 && f === 4)) }),
      pratica: { ex: 'sustenidos' } },
  ] },
  { nome: 'Primeiros acordes', licoes: [
    { id: 'acorde', titulo: 'O que é um acorde',
      texto: `<p>Um <strong>acorde</strong> são três ou mais notas tocadas juntas. No violão, você aperta algumas casas e toca várias cordas de uma vez.</p>
        <p>A cifra diz qual é: <strong>a letra sozinha é acorde maior</strong> (G = Sol maior), <strong>"m" é menor</strong> (Am = Lá menor) e <strong>"7" é com sétima</strong> (E7 = Mi com sétima).</p>
        <p>No desenho do acorde, os números são os <strong>dedos</strong>: 1 indicador, 2 médio, 3 anelar e 4 mínimo. Um <strong>×</strong> quer dizer que a corda não toca, e um <strong>○</strong> que ela toca solta.</p>`,
      sons: () => ouvirAcorde('Em') + ouvirAcorde('Am'),
      figura: () => ({ casas: 4, acorde: 'Em' }),
      legenda: 'Mi menor (Em): dedo 2 na 2ª casa da corda Lá, dedo 3 na 2ª casa da corda Ré, e as seis cordas tocam.',
      pratica: { quiz: ['cifraAcorde', 'dedo', 'simbolo', 'cifraAcorde', 'quantasAcorde', 'dedo', 'cifraAcorde', 'simbolo'] } },
    { id: 'primeiros', titulo: 'Os primeiros acordes',
      texto: `<p>Comece pelos mais fáceis: <strong>Em, Am, E, A e D</strong>. Usam dois ou três dedos e quase todas as cordas soltas.</p>
        <p>Aperte com a ponta dos dedos, bem perto do traste, e toque corda por corda para ver se todas soam limpas. Se uma corda sair abafada, algum dedo está encostando nela.</p>`,
      sons: () => ['Em', 'Am', 'E', 'A', 'D'].map(ouvirAcorde).join(''),
      figura: () => ({ casas: 4, acorde: 'Am' }),
      legenda: 'Lá menor (Am): a corda Mi grave não toca.',
      pratica: { ex: 'primeiros' } },
    { id: 'pares', titulo: 'Trocando de acorde',
      texto: `<p>Tocar música é trocar de acorde sem parar o ritmo. Treine de dois em dois, indo e voltando: Em ↔ Am, D ↔ A, A ↔ E, G ↔ C.</p>
        <p>Procure o dedo que não precisa sair do lugar (de Em para Am, o dedo 2 só muda de corda) e mexa os dedos todos juntos, não um de cada vez.</p>`,
      pratica: { ex: 'pares' } },
    { id: 'maiores', titulo: 'Mais acordes maiores',
      texto: `<p>Com <strong>C, G e F</strong> você completa os acordes maiores mais usados. O F daqui é o fácil, sem pestana: só as quatro cordas finas tocam.</p>`,
      sons: () => ['C', 'G', 'F'].map(ouvirAcorde).join(''),
      figura: () => ({ casas: 4, acorde: 'G' }),
      legenda: 'Sol maior (G).',
      pratica: { ex: 'maiores' } },
    { id: 'setima', titulo: 'Acordes com sétima',
      texto: `<p>O acorde com sétima tem uma nota a mais, que dá uma sensação de "quero ir para o próximo". Ele aparece quase sempre logo antes do acorde principal da música: G7 antes do C, D7 antes do G, A7 antes do D.</p>`,
      sons: () => ouvirAcorde('G7') + ouvirAcorde('C') + ouvirAcorde('D7') + ouvirAcorde('G'),
      figura: () => ({ casas: 4, acorde: 'D7' }),
      legenda: 'Ré com sétima (D7).',
      pratica: { ex: 'setima' } },
    { id: 'trocaG', titulo: 'Uma música inteira em Sol',
      texto: `<p>Os acordes <strong>G, Em, C, Am e D7</strong> tocam muitos hinos no tom de Sol. Este exercício troca entre eles na ordem em que costumam aparecer.</p>`,
      pratica: { ex: 'trocaG' } },
    { id: 'campo', titulo: 'Os acordes de um tom',
      texto: `<p>Cada tom tem uma "família" de acordes que combinam: o <strong>campo harmônico</strong>. Quase todo hino usa só eles. Os graus são contados a partir da nota do tom, com números romanos: maiúsculo é acorde maior, minúsculo é menor.</p>
        <p>Em Dó maior: <strong>I = C, ii = Dm, iii = Em, IV = F, V = G, vi = Am</strong>. O <strong>V7 (G7)</strong> é o que mais puxa de volta para o I.</p>
        <p>Na aba <strong>Acordes</strong> você vê o campo harmônico de qualquer tom, com os desenhos, e ouve sequências como I – IV – V7 – I.</p>`,
      sons: () => ['C', 'F', 'G7', 'C'].map(ouvirAcorde).join(''),
      figura: () => ({ casas: 4, acorde: 'G7' }),
      legenda: 'Sol com sétima (G7), o V7 do tom de Dó.',
      pratica: { quiz: ['campoGrau', 'campoV7', 'campoGrau', 'campoGrau', 'campoV7', 'campoGrau', 'campoGrau', 'campoV7'] } },
  ] },
  { nome: 'Mão direita: o ritmo', licoes: [
    { id: 'ritmo1', titulo: 'Batida para baixo e para cima',
      texto: `<p>Conte em voz alta <strong>1, 2, 3, 4</strong>: são os tempos do compasso. Entre um e outro cabe um "e": <strong>1 e 2 e 3 e 4 e</strong>.</p>
        <p>A mão direita sobe e desce sem parar, como um pêndulo. <strong>Nos números ela desce</strong>, passando por todas as cordas do acorde. <strong>No "e" ela sobe</strong>, tocando só as mais finas. Quando a seta não aparece, a mão se mexe do mesmo jeito, mas sem encostar nas cordas.</p>
        <p>Aqui são quatro para baixo e uma para cima, no "e" do 4. Mantenha o pulso solto.</p>`,
      pratica: { ritmo: { pad: 'D.D.D.DU', ts: [4, 4], bpm: 66, acorde: 'Em' } } },
    { id: 'ritmo2', titulo: 'O ritmo popular',
      texto: `<p>Esta é uma das batidas mais usadas no violão: <strong>1, 2 e, e 4 e</strong>. O segredo está no tempo 3: a mão desce <strong>sem tocar</strong> e só toca na volta.</p>
        <p>Diga em voz alta: "baixo, baixo cima, cima baixo cima". Comece devagar; se travar, volte para a batida anterior.</p>`,
      pratica: { ritmo: { pad: 'D.DU.UDU', ts: [4, 4], bpm: 66, acorde: 'G' } } },
    { id: 'ritmo3', titulo: 'Compasso de três tempos',
      texto: `<p>Muitos hinos são em <strong>3/4</strong>: conte 1, 2, 3, 1, 2, 3. O tempo 1 é o mais forte.</p>
        <p>A batida é uma para baixo no 1 e depois baixo e cima no 2 e no 3. Na lista de hinos, o compasso aparece ao lado do título, e o jogo ajusta a batida a ele.</p>`,
      pratica: { ritmo: { pad: 'D.DUDU', ts: [3, 4], bpm: 72, acorde: 'D' } } },
  ] },
  { nome: 'Hora de tocar', licoes: [
    { id: 'hino', titulo: 'Tocando um hino',
      texto: `<p>Você já sabe o suficiente para tocar. Na aba <strong>Hinos</strong>:</p>
        <p>1. Escolha <strong>Só ouvir</strong> para conhecer o hino com as notas descendo.<br>2. Depois toque a <strong>melodia</strong> com a velocidade em 50% e só a 1ª estrofe.<br>3. Quando ficar fácil, aumente a velocidade, ou tente os <strong>acordes</strong> e o <strong>dedilhado</strong>.<br>4. Nos acordes, comece com uma batida por acorde e depois mude o campo <strong>Batida</strong> para o ritmo fácil ou o popular.</p>
        <p>Use o <strong>metrônomo</strong> (na aba do afinador) para estudar as trocas devagar. Volte ao <strong>Treino do braço</strong> sempre que quiser: lá há escalas, arpejos, pestanas e trocas em outros tons.</p>`,
      pratica: { ir: '#hinos', rotulo: 'Ir para os hinos' } },
  ] },
];
const LICOES = MODULOS.flatMap(m => m.licoes);

// ---------- Progresso ----------
const trilha = Object.assign({ feitas: {}, atual: LICOES[0].id }, loja.ler('trilha', {}));
const salvarTrilha = () => loja.gravar('trilha', trilha);
const exercicioBom = id => Object.entries(loja.ler('recordes', {})).some(([k, v]) => k.startsWith(`braco|${id}|`) && v.estrelas >= 2);
const feita = l => !!trilha.feitas[l.id] || (l.pratica.ex && exercicioBom(l.pratica.ex));
const licaoAtual = () => LICOES.find(l => l.id === trilha.atual) || LICOES[0];
let voltaTrilha = null;      // lição que mandou para o Treino do braço

function renderAprender() { renderListaLicoes(); renderLicao(); }
function renderListaLicoes() {
  const atual = licaoAtual(), n = LICOES.filter(feita).length;
  $('aProgresso').innerHTML = `<b>${n} de ${LICOES.length}</b> lições concluídas<span class="barra"><i style="width:${n / LICOES.length * 100}%"></i></span>`;
  let k = 0;
  $('aLicoes').innerHTML = MODULOS.map(m => `<h2>${m.nome}</h2><ol class="licoes">${m.licoes.map(l => {
    k++;
    return `<li><button class="licao${l === atual ? ' ativa' : ''}${feita(l) ? ' feita' : ''}" data-licao="${l.id}"><span class="num">${feita(l) ? '✓' : k}</span><span>${l.titulo}</span></button></li>`;
  }).join('')}</ol>`).join('');
}

function renderLicao() {
  const l = licaoAtual(), i = LICOES.indexOf(l), mod = MODULOS.find(m => m.licoes.includes(l));
  const p = l.pratica, ex = p.ex && EXERCICIOS.find(e => e.id === p.ex);
  $('aLicao').innerHTML = `
    <p class="sobre">${mod.nome} · lição ${i + 1} de ${LICOES.length}${feita(l) ? ' · <span class="ok">concluída ✓</span>' : ''}</p>
    <h2 class="a-titulo">${l.titulo}</h2>
    <div class="a-texto">${l.texto}</div>
    ${l.sons ? `<div class="a-sons">${l.sons()}</div>` : ''}
    ${l.figura ? `<figure class="a-figura"><canvas id="aFigura"></canvas>${l.legenda ? `<figcaption>${l.legenda}</figcaption>` : ''}</figure>` : ''}
    <section class="a-pratica" id="aPratica">
      <h3>Prática</h3>
      ${p.quiz ? `<p>Responda ${p.quiz.length} perguntas. Para concluir a lição, acerte pelo menos ${Math.ceil(p.quiz.length * 0.75)}.</p><button class="principal" id="aQuiz">Começar as perguntas</button>`
        : p.ritmo ? '' : p.ex ? `<p><strong>${ex.nome}</strong>: ${ex.desc}</p><p class="nota">No Treino do braço. Dá para responder tocando no braço desenhado, sem violão, ou com o violão e o microfone. A lição fica concluída com 2 estrelas ou mais.</p><button class="principal" id="aPraticar">Praticar no Treino do braço</button>`
        : `<button class="principal" id="aIr">${p.rotulo}</button>`}
    </section>
    <nav class="a-nav">
      ${i > 0 ? `<button class="link" data-licao="${LICOES[i - 1].id}">← ${LICOES[i - 1].titulo}</button>` : '<span></span>'}
      ${i < LICOES.length - 1 ? `<button class="link" data-licao="${LICOES[i + 1].id}">${LICOES[i + 1].titulo} →</button>` : ''}
    </nav>`;
  if (l.figura) desenharFigura($('aFigura'), l.figura());
  if (p.ritmo) montarTreinoRitmo($('aPratica'), p.ritmo, () => {
    trilha.feitas[l.id] = true; salvarTrilha(); renderListaLicoes();
    const prox = LICOES[i + 1];
    if (prox && !$('rtProx')) { $('rtOuvir').insertAdjacentHTML('afterend', '<button class="link" id="rtProx"></button>'); $('rtProx').textContent = `Próxima lição: ${prox.titulo}`; $('rtProx').addEventListener('click', () => escolherLicao(prox.id, true)); }
  });
  $('aQuiz')?.addEventListener('click', () => comecarQuiz(l));
  $('aPraticar')?.addEventListener('click', () => { obterAudio(); tOp.ex = p.ex; salvarTreino(); voltaTrilha = l.id; location.hash = '#braco'; });
  $('aIr')?.addEventListener('click', () => { trilha.feitas[l.id] = true; salvarTrilha(); location.hash = p.ir; });
}

function escolherLicao(id, rolar) {
  silenciar(); Qz.ativo = false;
  trilha.atual = id; salvarTrilha(); renderAprender();
  if (rolar) $(innerWidth <= 860 ? 'aLicao' : 'painelAprender').scrollIntoView({ behavior: 'smooth' });
}
$('aLicoes').addEventListener('click', e => { const b = e.target.closest('[data-licao]'); if (b) escolherLicao(b.dataset.licao, innerWidth <= 860); });
$('aLicao').addEventListener('click', e => {
  const nav = e.target.closest('.a-nav [data-licao]'); if (nav) { escolherLicao(nav.dataset.licao, true); return; }
  const b = e.target.closest('.ouvir'); if (!b) return;
  obterAudio(); silenciar();
  const t = audio.currentTime + 0.05;
  if (b.dataset.acorde) { const { raiz, tipo } = lerAcorde(b.dataset.acorde); tocarBatida(notasDaForma(formaDe(raiz, tipo, true)), t, 2); }
  else b.dataset.som.split(' ').map(Number).forEach((m, k) => tocarViolao(m, t + k * 0.42, 1.1));
});

// volta do Treino do braço: conclui a lição e oferece o caminho de volta
function aoTerminarTreino(ex, estrelas) {
  const l = LICOES.find(x => x.id === voltaTrilha);
  if (!l || l.pratica.ex !== ex.id) return;
  if (estrelas >= 2) { trilha.feitas[l.id] = true; salvarTrilha(); }
  const prox = LICOES[LICOES.indexOf(l) + 1];
  const div = document.createElement('div');
  div.className = 'a-volta';
  div.innerHTML = estrelas >= 2 ? `<p><strong>Lição "${l.titulo}" concluída.</strong></p><button class="principal">Voltar para a trilha${prox ? ': ' + prox.titulo : ''}</button>`
    : `<p>Para concluir a lição "${l.titulo}", faça 2 estrelas ou mais. Repita o exercício ou volte para reler a explicação.</p><button class="secundario">Voltar para a lição</button>`;
  div.querySelector('button').addEventListener('click', () => { voltaTrilha = null; trilha.atual = estrelas >= 2 && prox ? prox.id : l.id; salvarTrilha(); location.hash = '#aprender'; });
  $('tRelatorio').prepend(div);
}

// ---------- Quiz ----------
const Qz = { ativo: false, l: null, perguntas: [], i: 0, certas: 0, respondida: false };

function comecarQuiz(l) {
  Object.assign(Qz, { ativo: true, l, i: 0, certas: 0, perguntas: l.pratica.quiz.map(k => Q[k]()) });
  // nada de duas perguntas iguais seguidas
  for (let k = 1; k < Qz.perguntas.length; k++) if (Qz.perguntas[k].p === Qz.perguntas[k - 1].p) Qz.perguntas[k] = Q[l.pratica.quiz[k]]();
  renderPergunta();
}

function renderPergunta() {
  const q = Qz.perguntas[Qz.i];
  Qz.respondida = false;
  q.opcoes = q.opcoes || embaralhar([q.certa, ...q.erradas.slice(0, 3)]);
  $('aPratica').innerHTML = `
    <h3>Pergunta ${Qz.i + 1} de ${Qz.perguntas.length}</h3>
    <p class="a-pergunta">${q.p}</p>
    <div class="a-opcoes">${q.opcoes.map((o, k) => `<button data-op="${k}">${o}</button>`).join('')}</div>
    <p class="a-explica" id="aExplica"></p>
    <button class="principal" id="aProxima" hidden>${Qz.i + 1 < Qz.perguntas.length ? 'Próxima' : 'Ver o resultado'}</button>`;
  $('aPratica').querySelector('.a-opcoes').addEventListener('click', e => {
    const b = e.target.closest('[data-op]'); if (!b || Qz.respondida) return;
    Qz.respondida = true;
    const escolha = q.opcoes[Number(b.dataset.op)], certo = escolha === q.certa;
    if (certo) Qz.certas++;
    $('aPratica').querySelectorAll('[data-op]').forEach(x => {
      const o = q.opcoes[Number(x.dataset.op)];
      x.classList.toggle('certa', o === q.certa); x.classList.toggle('errada', x === b && !certo); x.disabled = true;
    });
    $('aExplica').innerHTML = `<b>${certo ? 'Certo!' : 'Não é essa.'}</b> ${q.explica}`;
    $('aExplica').className = 'a-explica ' + (certo ? 'ok' : 'erro');
    $('aProxima').hidden = false; $('aProxima').focus();
  });
  $('aProxima').addEventListener('click', () => { if (++Qz.i < Qz.perguntas.length) renderPergunta(); else fimQuiz(); });
}

function fimQuiz() {
  const l = Qz.l, n = Qz.perguntas.length, ok = Qz.certas >= Math.ceil(n * 0.75), prox = LICOES[LICOES.indexOf(l) + 1];
  Qz.ativo = false;
  if (ok) { trilha.feitas[l.id] = true; salvarTrilha(); }
  $('aPratica').innerHTML = `
    <h3>Resultado</h3>
    <p class="a-pergunta">${Qz.certas} de ${n} certas. ${ok ? 'Lição concluída!' : `Faltou pouco: precisa de ${Math.ceil(n * 0.75)}. Releia a explicação e tente de novo.`}</p>
    ${ok && prox ? `<button class="principal" data-licao-prox="${prox.id}">Próxima lição: ${prox.titulo}</button>` : ''}
    <button class="${ok && prox ? 'secundario' : 'principal'}" id="aDeNovo">Responder de novo</button>`;
  $('aDeNovo').addEventListener('click', () => comecarQuiz(l));
  $('aPratica').querySelector('[data-licao-prox]')?.addEventListener('click', e => escolherLicao(e.target.dataset.licaoProx, true));
  if (ok) renderListaLicoes();
}

// ---------- Figura: o braço deitado, 1ª corda em cima ----------
function desenharFigura(c, fig) {
  const dpr = devicePixelRatio || 1, W = c.clientWidth;
  if (!W) return;
  const esq = 96, dir = 16, topo = 22, dy = Math.max(22, Math.min(30, W / 22)), H = topo + dy * 5 + 40;
  c.style.height = H + 'px';
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const n = fig.casas, dx = (W - esq - dir) / n, x0 = esq;
  const Y = corda => topo + (5 - corda) * dy, X = casa => casa === 0 ? x0 - 18 : x0 + (casa - 0.5) * dx;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // madeira, marcas e trastes
  const mad = ctx.createLinearGradient(0, Y(5), 0, Y(0));
  mad.addColorStop(0, '#2b150d'); mad.addColorStop(0.5, '#422418'); mad.addColorStop(1, '#2b150d');
  ctx.fillStyle = mad; ctx.fillRect(x0, Y(5) - 12, n * dx, 5 * dy + 24);
  ctx.fillStyle = '#d8c9ad66';
  for (let f = 1; f <= n; f++) {
    const bol = f === 12 ? [1.5, 3.5] : [3, 5, 7, 9].includes(f) ? [2.5] : [];
    for (const b of bol) { ctx.beginPath(); ctx.arc(X(f), topo + b * dy, 5, 0, 7); ctx.fill(); }
  }
  ctx.fillStyle = '#cdbfa8'; for (let f = 1; f <= n; f++) ctx.fillRect(x0 + f * dx - 1, Y(5) - 12, 2, 5 * dy + 24);
  ctx.fillStyle = '#1d1915'; ctx.fillRect(x0 - 4, Y(5) - 14, 6, 5 * dy + 28);
  // cordas
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = i < 3 ? '#c4a878' : '#cfc7b8'; ctx.lineWidth = 3.2 - i * 0.42;
    ctx.beginPath(); ctx.moveTo(x0, Y(i)); ctx.lineTo(x0 + n * dx, Y(i)); ctx.stroke();
    ctx.fillStyle = '#1d1915'; ctx.font = `600 13px ${SERIF}`; ctx.textAlign = 'right';
    ctx.fillText(`${ORDINAL_CORDA(i)} ${NOMES_CORDAS[i]}`, x0 - 40, Y(i)); ctx.textAlign = 'center';
  }
  ctx.fillStyle = '#5f574c'; ctx.font = `600 11px ${SANS}`;
  for (let f = 1; f <= n; f++) ctx.fillText(f, X(f), Y(0) + 26);

  const r = Math.min(dy * 0.46, dx * 0.44, 15);
  const ponto = (corda, casa, txt, destaque) => {
    ctx.fillStyle = destaque ? '#d9a441' : '#2f5a45'; ctx.beginPath(); ctx.arc(X(casa), Y(corda), r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#f3ede1'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = destaque ? '#1d1915' : '#f3ede1';
    ctx.font = `700 ${Math.round(r * (txt.length > 3 ? 0.62 : txt.length > 2 ? 0.72 : 0.85))}px ${SANS}`;
    ctx.fillText(txt, X(casa), Y(corda) + 1);
  };
  if (fig.acorde) {
    const { raiz, tipo } = lerAcorde(fig.acorde), f = formaDe(raiz, tipo, true);
    f.casas.forEach((v, i) => {
      if (v) return;
      ctx.strokeStyle = '#1d1915'; ctx.lineWidth = 2; ctx.beginPath();
      const x = x0 - 18, y = Y(i);
      if (v === null) { ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6); }
      else ctx.arc(x, y, 7, 0, 7);
      ctx.stroke();
    });
    f.casas.forEach((v, i) => { if (v) ponto(i, v, String(f.dedos[i])); });
  }
  for (const m of fig.marcas || []) ponto(m.corda, m.casa, m.txt, m.destaque);
}
addEventListener('resize', () => { if (location.hash === '#aprender' && $('aFigura')) { const l = licaoAtual(); if (l.figura) desenharFigura($('aFigura'), l.figura()); } });
