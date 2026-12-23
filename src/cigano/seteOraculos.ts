/**
 * Os 7 oráculos do Cigano, cada um com o seu jogo e a sua leitura profunda (só do servidor).
 * Cada oráculo devolve: os fatos calculados (o que aparece na tela), o jogo (cartas, búzios, opelê)
 * e a base de dados que a IA usa para escrever a leitura. A IA nunca inventa posição, número ou odù:
 * tudo o que ela interpreta está calculado aqui.
 */
import crypto from 'crypto';
import { buildConsultaSuprema } from '../oraculos/index.js';
import { calculateCabala } from '../oraculos/cabalaEngine.js';
import { calculateLoveSynastry } from '../oraculos/loveSynastryEngine.js';
import { MERINDILOGUN_ODUS } from '../oraculos/buziosEngine.js';
import { QUEDAS_BUZIOS } from '../oraculos/buzios-supremo.js';
import { mapaAstral, signoDe, ELEMENTO_DO_SIGNO, type MapaAstral } from '../oraculos/efemerides.js';
import { acharCidade } from '../oraculos/lugar.js';
import { desenhoOdu, lancarOpele, textoDoMeji } from '../oraculos/ifa.js';
import type { ChaveLivro } from './livros.js';
import { ANO_PESSOAL, type DadosNatais } from './natal.js';
import type { CartaCigano } from './metodo.js';
import { AVISOS_DO_LIVRO, agoraBrasilia } from './persona.js';
import { ESTRUTURA_NOVOS, NOVOS_ORACULOS, type NovoOraculoId } from './copiaConsulta.js';
import type { OracleRawResult } from '../types/spiritual.js';

export const ORACULOS = [
  { id: 'tarot', titulo: 'Tarô de Thoth', subtitulo: 'Sete cartas abertas agora para a vida da pessoa' },
  { id: 'astrologia', titulo: 'Astrologia', subtitulo: 'O céu do dia do nascimento: Sol, Lua e planetas' },
  { id: 'numerologia', titulo: 'Numerologia', subtitulo: 'Os números do nome e da data' },
  { id: 'cabala', titulo: 'Cabala', subtitulo: 'O anjo guardião e a esfera da Árvore da Vida' },
  { id: 'odu', titulo: 'Odù de Ifá', subtitulo: 'Opelê lançado agora (256 caminhos)' },
  { id: 'buzios', titulo: 'Búzios', subtitulo: '16 búzios jogados agora' },
  { id: 'compatibilidade', titulo: 'Compatibilidade', subtitulo: 'Os dois mapas lado a lado' },
] as const;
export type OraculoId = (typeof ORACULOS)[number]['id'] | NovoOraculoId;
export const ORACULO_IDS = [...ORACULOS, ...NOVOS_ORACULOS].map((o) => o.id) as OraculoId[];

export interface Fato { rotulo: string; valor: string; detalhe?: string }
/** Carta sem imagem, letra, moeda ou dado: um símbolo grande com o nome embaixo. */
export interface Peca { casa: string; simbolo: string; nome: string; vermelho?: boolean }
export type JogoVisual =
  | { tipo: 'cartas'; cartas: Array<{ casa: string; id: string; nome: string; imagem?: string }> }
  | { tipo: 'pecas'; pecas: Peca[] }
  | { tipo: 'quedas'; quedas: Array<{ rotulo: string; conchas: boolean[]; abertos: number; fechados: number; queda: string }> }
  | { tipo: 'buzios'; conchas: boolean[]; abertos: number; fechados: number; queda: string }
  | { tipo: 'opele'; jogo: { nome: string; marcas: number[]; numero: number; desenho: string[] } };

/** livro: qual parte do livro (odù de Ifá ou queda dos búzios) o servidor junta à base. Nunca vai para a tela. */
export interface PreparoOraculo { id: OraculoId; titulo: string; fatos: Fato[]; jogo?: JogoVisual; base: string; livro?: ChaveLivro; /** O que saiu, para procurar nos livros do Cérebro. */ raw?: OracleRawResult }

export const CASAS_TAROT = [
  { casa: 'Quem é agora', foco: 'como a pessoa está hoje, a energia que carrega e como chega na consulta' },
  { casa: 'O que sente', foco: 'o coração, as emoções, o que pesa por dentro' },
  { casa: 'O que esconde', foco: 'o oculto, o que não fala, medos e segredos, o que está por trás' },
  { casa: 'Amor', foco: 'vida amorosa, quem está perto, o que vem no amor' },
  { casa: 'Dinheiro e trabalho', foco: 'trabalho, dinheiro, oportunidades e bloqueios materiais' },
  { casa: 'Espiritual', foco: 'proteção, guias, energia espiritual, o que limpa e o que pesa' },
  { casa: 'Conselho e destino', foco: 'o caminho, o que fazer e para onde a vida está indo' },
];

const nn = (v: any) => (v == null || v === '' ? '—' : String(v));

/** Refaz o MESMO jogo que já saiu (a leitura é nova, o jogo não muda). Null quando os dados não conferem. */
export function repetirJogo(id: string, jogo: any, dados: DadosNatais, baralho: CartaCigano[], nowMs: number): PreparoOraculo | null {
  if (id === 'tarot' && jogo?.tipo === 'cartas' && Array.isArray(jogo.cartas)) {
    const cartas = jogo.cartas.slice(0, CASAS_TAROT.length).map((c: any) => baralho.find((b) => b.id === c?.id));
    return cartas.length === CASAS_TAROT.length && cartas.every(Boolean) && new Set(cartas).size === cartas.length ? oraculoTarot(dados, cartas as CartaCigano[], nowMs) : null;
  }
  if (id === 'odu' && jogo?.tipo === 'opele') {
    const m = jogo.jogo?.marcas;
    if (!Array.isArray(m) || m.length !== 8 || !m.every((x: any) => x === 1 || x === 2)) return null;
    let i = 0;
    return oraculoOdu(dados, nowMs, () => m[i++] - 1);
  }
  if (id === 'buzios' && jogo?.tipo === 'buzios') {
    const c = jogo.conchas;
    if (!Array.isArray(c) || c.length !== 16 || !c.every((x: any) => typeof x === 'boolean')) return null;
    let i = 0;
    return oraculoBuzios(dados, nowMs, () => (c[i++] ? 1 : 0));
  }
  return null;
}

function idade(birthDate: string, nowMs: number): number {
  const [y, m, d] = birthDate.split('-').map(Number);
  const hoje = new Date(nowMs - 3 * 3_600_000);
  let a = hoje.getUTCFullYear() - y;
  if (hoje.getUTCMonth() + 1 < m || (hoje.getUTCMonth() + 1 === m && hoje.getUTCDate() < d)) a--;
  return a;
}

export function cabecalho(dados: DadosNatais, nowMs: number): string {
  return `CONSULENTE: ${dados.fullName} · nascimento ${dados.birthDate.split('-').reverse().join('/')}${dados.birthTime ? ` às ${dados.birthTime}` : ' (hora não informada)'}${dados.birthPlace ? ` em ${dados.birthPlace}` : ' (cidade não informada)'} · ${idade(dados.birthDate, nowMs)} anos · consulta em ${agoraBrasilia(nowMs)}`;
}

// --------------------------------------------------------------------------------------------- Tarô
export function oraculoTarot(dados: DadosNatais, baralho: CartaCigano[], nowMs: number): PreparoOraculo {
  const cartas = baralho.slice(0, CASAS_TAROT.length);
  const fatos = cartas.map((c, i) => ({ rotulo: `${i + 1}. ${CASAS_TAROT[i].casa}`, valor: c.nome, detalhe: c.traducao || c.luz }));
  const base = [
    cabecalho(dados, nowMs),
    'TIRAGEM DAS 7 CASAS (cartas embaralhadas e tiradas agora; Tarô de Thoth com os nomes tradicionais):',
    ...cartas.map((c, i) => [
      `CASA ${i + 1} — ${CASAS_TAROT[i].casa.toUpperCase()} (${CASAS_TAROT[i].foco}): ${c.nome}${c.entidade ? ` · rege: ${c.entidade}` : ''}`,
      c.traducao ? `  tradução do dono: ${c.traducao}` : '',
      c.significado ? `  significado: ${c.significado}` : '',
      `  luz: ${c.luz}`, `  sombra: ${c.sombra}`, `  conselho: ${c.conselho}`,
      c.alerta ? `  alerta: ${c.alerta}` : '',
      (c as any).minhaLeitura ? `  LEITURA DO PRÓPRIO DONO (tem prioridade): ${(c as any).minhaLeitura}` : '',
    ].filter(Boolean).join('\n')),
  ].join('\n');
  return { id: 'tarot', titulo: 'Tarô de Thoth', fatos, base, jogo: { tipo: 'cartas', cartas: cartas.map((c, i) => ({ casa: CASAS_TAROT[i].casa, id: c.id, nome: c.nome, imagem: c.imagem })) } };
}

// ----------------------------------------------------------------------------------------- Astrologia
const SENTIDO_ASTRO: Record<string, string> = {
  Sol: 'essência, identidade, vontade, o pai',
  Lua: 'emoções, necessidades, a mãe, o lar, o que dá segurança',
  Mercúrio: 'mente, fala, estudo, negócios e jeito de pensar',
  Vênus: 'amor, prazer, beleza, dinheiro que atrai e o que valoriza',
  Marte: 'ação, desejo, coragem, raiva e sexualidade',
  Júpiter: 'sorte, fé, expansão e onde a vida ajuda',
  Saturno: 'provas, medos, responsabilidade e onde amadurece pela dor',
  Urano: 'liberdade e rupturas (geração)',
  Netuno: 'sonhos, espiritualidade e ilusões (geração)',
};

const CASA_SENTIDO = ['eu, corpo, jeito de ser', 'dinheiro e valores', 'irmãos, estudos, comunicação', 'lar, família, raízes, a mãe', 'amores, filhos, prazer, criatividade', 'trabalho do dia a dia e saúde', 'casamento, sócios, inimigos declarados', 'crises, sexo, heranças, transformação', 'fé, viagens, estudos superiores', 'carreira, destino público, o pai', 'amigos, grupos, sonhos', 'o oculto, karma, inimigos ocultos, espiritualidade'];
const fmt = (lon: number) => { const s = signoDe(lon); return `${s.signo} ${s.grau}°${String(s.minuto).padStart(2, '0')}'`; };

export function textoMapaAstral(m: MapaAstral): string[] {
  const linhas = m.posicoes.map((p) => {
    const lua = p.astro === 'Lua' && !m.horaConhecida && m.luaPossivel.length > 1
      ? ` (sem a hora, a Lua pode estar em ${m.luaPossivel.join(' ou ')}; ao meio-dia estava em ${p.signo})` : '';
    return `${p.astro} em ${p.signo} ${p.grau}°${String(p.minuto).padStart(2, '0')}'${p.retrogrado ? ' retrógrado' : ''}${lua} — ${SENTIDO_ASTRO[p.astro]}`;
  });
  return [
    ...linhas,
    `Fase da Lua no nascimento: ${m.fase.nome} (${m.fase.iluminacao}% iluminada) — ${m.fase.sentido}`,
    `Elementos (peso): Fogo ${m.elementos.Fogo}, Terra ${m.elementos.Terra}, Ar ${m.elementos.Ar}, Água ${m.elementos.Água}. Dominante: ${m.elementoDominante}. Mais fraco: ${m.elementoFraco}.`,
    `Modalidades: Cardinal ${m.modalidades.Cardinal}, Fixo ${m.modalidades.Fixo}, Mutável ${m.modalidades.Mutável}.`,
    m.aspectos.length ? `Aspectos principais: ${m.aspectos.map((a) => `${a.a} ${a.tipo} ${a.b} (orbe ${a.orbe}°)`).join('; ')}` : 'Aspectos principais: nenhum aspecto forte entre os planetas pessoais.',
    ...(m.casas ? [
      `Ascendente: ${fmt(m.casas.ascendente)} — como a pessoa chega, a máscara, o corpo e o jeito de começar`,
      `Meio do Céu: ${fmt(m.casas.meioDoCeu)} — vocação, carreira e o que a vida pede que ela realize`,
      `Casas (Placidus, ${m.lugar!.nome} - ${m.lugar!.uf}): ${m.casas.cuspides.map((c, i) => `${i + 1}ª ${fmt(c)}`).join('; ')}`,
      `Astros nas casas: ${m.posicoes.map((p) => `${p.astro} na casa ${m.casas!.casaDoAstro[p.astro]} (${CASA_SENTIDO[m.casas!.casaDoAstro[p.astro]! - 1]})`).join('; ')}`,
    ] : [m.horaConhecida ? 'Ascendente e casas: não calculados (sem a cidade de nascimento).' : 'Ascendente e casas: não calculados (sem a hora de nascimento).']),
  ];
}

export function oraculoAstrologia(dados: DadosNatais, nowMs: number): PreparoOraculo {
  const m = mapaAstral(dados.birthDate, dados.birthTime, acharCidade(dados.birthPlace));
  const fatos: Fato[] = m.posicoes.map((p) => ({
    rotulo: p.astro,
    valor: p.astro === 'Lua' && !m.horaConhecida && m.luaPossivel.length > 1 ? m.luaPossivel.join(' ou ') : `${p.signo} ${p.grau}°${p.retrogrado ? ' ℞' : ''}`,
    detalhe: SENTIDO_ASTRO[p.astro],
  }));
  if (m.casas) {
    fatos.unshift({ rotulo: 'Meio do Céu', valor: fmt(m.casas.meioDoCeu), detalhe: 'vocação e destino público' });
    fatos.unshift({ rotulo: 'Ascendente', valor: fmt(m.casas.ascendente), detalhe: 'como a pessoa chega e se mostra' });
    for (const f of fatos) { const casa = m.casas.casaDoAstro[f.rotulo as keyof typeof m.casas.casaDoAstro]; if (casa) f.valor += ` · casa ${casa}`; }
  }
  fatos.push({ rotulo: 'Lua do nascimento', valor: m.fase.nome, detalhe: m.fase.sentido });
  fatos.push({ rotulo: 'Elemento forte', valor: m.elementoDominante, detalhe: `falta ${m.elementoFraco}` });
  const ceuHoje = mapaAstral(new Date(nowMs - 3 * 3_600_000).toISOString().slice(0, 10), new Date(nowMs - 3 * 3_600_000).toISOString().slice(11, 16));
  const base = [
    cabecalho(dados, nowMs),
    `MAPA DO NASCIMENTO (posições reais calculadas; zodíaco tropical; hora do relógio ${m.lugar ? `em ${m.lugar.nome} - ${m.lugar.uf}` : 'de Brasília'}, com o horário de verão da época):`,
    ...textoMapaAstral(m),
    '',
    'CÉU DE HOJE (trânsitos para comparar com o mapa):',
    ...ceuHoje.posicoes.filter((p) => p.astro !== 'Lua').map((p) => `${p.astro} em ${p.signo} ${p.grau}°${p.retrogrado ? ' retrógrado' : ''}`),
    `Lua de hoje: ${ceuHoje.posicoes[1].signo}, ${ceuHoje.fase.nome}`,
  ].join('\n');
  return { id: 'astrologia', titulo: 'Astrologia', fatos, base };
}

// ---------------------------------------------------------------------------------------- Numerologia
export function oraculoNumerologia(dados: DadosNatais, nowMs: number): PreparoOraculo {
  const c: any = buildConsultaSuprema({ fullName: dados.fullName, birthDate: dados.birthDate, birthTime: dados.birthTime || null, question: '' } as any);
  const n = c.numerologia || {};
  const p = n.pitagorica || {}, it = n.interpretacoes || {}, cic = n.ciclos || {}, pin = n.pinaculos || {}, des = n.desafios || {};
  const kar = n.karma || {};
  const caminho1 = (() => { let x = Number(p.caminhoVida) || 0; while (x > 9) x = String(x).split('').map(Number).reduce((a, b) => a + b, 0); return x; })();
  const fimPrimeiro = 36 - caminho1;
  const diaReduzido = (() => { let x = Number(dados.birthDate.slice(8, 10)); while (x > 9 && x !== 11 && x !== 22) x = String(x).split('').map(Number).reduce((a, b) => a + b, 0); return x; })();
  const interp = (k: string) => (it[k] ? `luz: ${it[k].luz} | sombra: ${it[k].sombra} | missão: ${it[k].missao}` : '');
  const fatos: Fato[] = [
    { rotulo: 'Destino (caminho de vida)', valor: nn(p.caminhoVida), detalhe: it.caminhoVida?.luz },
    { rotulo: 'Expressão', valor: nn(p.expressao), detalhe: it.expressao?.luz },
    { rotulo: 'Alma', valor: nn(p.alma), detalhe: it.alma?.luz },
    { rotulo: 'Personalidade', valor: nn(p.personalidade), detalhe: it.personalidade?.luz },
    { rotulo: 'Dia de nascimento', valor: String(diaReduzido), detalhe: 'um talento particular' },
    { rotulo: 'Maturidade', valor: nn(p.maturidade), detalhe: 'o que se desenvolve depois dos 40 anos' },
    { rotulo: 'Ano pessoal', valor: nn(cic.anoPessoal), detalhe: ANO_PESSOAL[Number(cic.anoPessoal)] },
    { rotulo: 'Lições kármicas', valor: (kar.licoesKarmicas || []).join(', ') || 'nenhuma' },
    { rotulo: 'Dívidas kármicas', valor: (kar.dividasKarmicas || []).join(', ') || 'nenhuma' },
    { rotulo: 'Pináculos', valor: [pin.primeiro, pin.segundo, pin.terceiro, pin.quarto].map(nn).join(' · ') },
    { rotulo: 'Desafios', valor: [des.primeiro, des.segundo, des.terceiro, des.quarto].map(nn).join(' · ') },
  ];
  const base = [
    cabecalho(dados, nowMs),
    'NUMEROLOGIA PITAGÓRICA (calculada do nome completo e da data):',
    `Destino (caminho de vida) ${p.caminhoVida} — ${interp('caminhoVida')}`,
    `Expressão ${p.expressao} — ${interp('expressao')}`,
    `Alma (motivação) ${p.alma} — ${interp('alma')}`,
    `Personalidade ${p.personalidade} — ${interp('personalidade')}`,
    `Dia de nascimento ${diaReduzido} — um talento particular`,
    `Maturidade ${p.maturidade} (destino + expressão: o que se desenvolve depois dos 40 anos) — ${interp('destino')}`,
    `Ciclos: ano pessoal ${cic.anoPessoal} (${ANO_PESSOAL[Number(cic.anoPessoal)] || ''}), mês pessoal ${cic.mesPessoal}, dia pessoal ${cic.diaPessoal}`,
    `Pináculos (fases da vida): 1º ${pin.primeiro} (do nascimento até ${fimPrimeiro} anos), 2º ${pin.segundo} (${fimPrimeiro + 1}–${fimPrimeiro + 9}), 3º ${pin.terceiro} (${fimPrimeiro + 10}–${fimPrimeiro + 18}), 4º ${pin.quarto} (de ${fimPrimeiro + 19} em diante). Idade atual: ${idade(dados.birthDate, nowMs)} anos.`,
    `Desafios nas mesmas fases: ${des.primeiro}, ${des.segundo}, ${des.terceiro}, ${des.quarto}`,
    `Lições kármicas (números que faltam no nome): ${(kar.licoesKarmicas || []).join(', ') || 'nenhuma'} · Dívidas kármicas: ${(kar.dividasKarmicas || []).join(', ') || 'nenhuma'}`,
  ].join('\n');
  return { id: 'numerologia', titulo: 'Numerologia', fatos, base };
}

// ---------------------------------------------------------------------------------------------- Cabala
export function oraculoCabala(dados: DadosNatais, nowMs: number): PreparoOraculo {
  const cab: any = calculateCabala(dados.birthDate, dados.birthTime);
  const c: any = buildConsultaSuprema({ fullName: dados.fullName, birthDate: dados.birthDate, birthTime: dados.birthTime || null, question: '' } as any);
  const seph = c.cabala?.cabala?.sephirah || {};
  const anjo = cab.guardianAngel || {};
  const fatos: Fato[] = [
    { rotulo: 'Anjo guardião', valor: `${nn(anjo.name)} (nº ${nn(anjo.number)} dos 72)`, detalhe: `${anjo.degrees} · ${anjo.period}` },
    { rotulo: 'Coro angelical', valor: nn(anjo.choir || cab.angelicChoir) },
    { rotulo: 'Arcanjo do coro', valor: nn(anjo.archangel) },
    { rotulo: 'Sephirah', valor: seph.nome ? `${seph.nome} (${seph.traducao})` : nn(cab.sephirahName), detalhe: seph.luz },
    { rotulo: 'Arcanjo regente', valor: nn(cab.rulingArchangel) },
    { rotulo: 'Atributo divino', valor: nn(cab.divineAttribute) },
  ];
  const base = [
    cabecalho(dados, nowMs),
    'CABALA (anjo pelo grau do Sol no nascimento, entre os 72 anjos do Shem HaMephorash; sephirah pela data):',
    `Anjo guardião: ${anjo.name}, número ${anjo.number} dos 72, coro dos ${anjo.choir}, arcanjo ${anjo.archangel}, faixa ${anjo.degrees}, período ${anjo.period}`,
    `Sephirah: ${seph.nome || cab.sephirahName} (${seph.traducao || ''}) — luz: ${seph.luz || ''} | sombra: ${seph.sombra || ''} | missão: ${seph.missao || ''}`,
    `Arcanjo regente da sephirah: ${cab.rulingArchangel} · atributo divino: ${cab.divineAttribute}`,
    `Correção espiritual: ${c.cabala?.cabala?.correcaoEspiritual || '—'}`,
  ].join('\n');
  return { id: 'cabala', titulo: 'Cabala', fatos, base };
}

// ------------------------------------------------------------------------------------------- Odù de Ifá
function textoOdu(t: any): string {
  if (!t) return '';
  return [`tradução: ${t.traducao}`, `significado: ${t.significado}`, `luz: ${t.luz}`, `sombra: ${t.sombra}`, `missão: ${t.missao}`,
    `ensinamento: ${t.ensinamento}`, `conselho: ${t.conselho}`, `alerta: ${t.alerta}`, `orixás e forças: ${(t.orixas || []).join(', ')}`].map((l) => `  ${l}`).join('\n');
}

export function oraculoOdu(dados: DadosNatais, nowMs: number, rand?: (n: number) => number): PreparoOraculo {
  const { odu, marcas } = lancarOpele(rand);
  const tD = textoDoMeji(odu.direita), tE = textoDoMeji(odu.esquerda);
  const fatos: Fato[] = [
    { rotulo: 'Opelê lançado agora', valor: odu.nome, detalhe: `caminho ${odu.numero} de 256` },
    { rotulo: 'Perna direita (manda)', valor: odu.direita.nome, detalhe: tD?.significado },
    { rotulo: 'Perna esquerda', valor: odu.esquerda.nome, detalhe: tE?.significado },
    { rotulo: 'Orixás e forças', valor: [...new Set([...(tD?.orixas || []), ...(odu.meji ? [] : tE?.orixas || [])])].slice(0, 6).join(', ') || '—' },
  ];
  const base = [
    cabecalho(dados, nowMs),
    'ODÙ DE IFÁ (o odù só se conhece jogando: não existe odù pela data de nascimento)',
    `OPELÊ LANÇADO AGORA (8 metades, sorteio real): ${odu.nome} — caminho ${odu.numero} dos 256${odu.meji ? ' (Méjì: as duas pernas iguais, força dobrada)' : ' (Ọmọ Odù: perna direita manda, esquerda completa)'}`,
    `Desenho (esquerda | direita): ${desenhoOdu(odu).join(' / ')}`,
    `Perna direita — ${odu.direita.nome}:`, textoOdu(tD),
    ...(odu.meji ? [] : [`Perna esquerda — ${odu.esquerda.nome}:`, textoOdu(tE)]),
  ].filter(Boolean).join('\n');
  return { id: 'odu', titulo: 'Odù de Ifá', fatos, base, livro: { tipo: 'ifa', direita: odu.direita.ordem, esquerda: odu.esquerda.ordem, orixas: [...new Set([...(tD?.orixas || []), ...(odu.meji ? [] : tE?.orixas || [])])] }, jogo: { tipo: 'opele', jogo: { nome: odu.nome, marcas, numero: odu.numero, desenho: desenhoOdu(odu) } } };
}

// ---------------------------------------------------------------------------------------------- Búzios
export function jogarBuzios(rand: (n: number) => number = (n) => crypto.randomInt(0, n)): boolean[] {
  return Array.from({ length: 16 }, () => rand(2) === 1);
}

export function oraculoBuzios(dados: DadosNatais, nowMs: number, rand?: (n: number) => number): PreparoOraculo {
  const conchas = jogarBuzios(rand);
  const abertos = conchas.filter(Boolean).length;
  const m: any = (MERINDILOGUN_ODUS as any)[abertos];
  const q: any = (QUEDAS_BUZIOS as any[]).find((x) => x.queda === abertos);
  const nome = q?.nome || m?.name || '—';
  const fatos: Fato[] = [
    { rotulo: 'Búzios abertos', valor: `${abertos} de 16`, detalhe: `${16 - abertos} fechados` },
    { rotulo: 'Queda', valor: nome, detalhe: q?.traducao || m?.energy },
    { rotulo: 'Orixás que falam', valor: (q?.orixas || []).join(', ') || '—' },
    { rotulo: 'Cores', valor: (q?.cores || []).join(', ') || '—' },
  ];
  const base = [
    cabecalho(dados, nowMs),
    `BÚZIOS JOGADOS AGORA (16 conchas, sorteio real): ${abertos} abertos e ${16 - abertos} fechados → queda ${abertos}: ${nome}`,
    q ? [`tradução: ${q.traducao}`, `significado: ${q.significado}`, `luz: ${q.luz}`, `sombra: ${q.sombra}`, `conselho: ${q.conselho}`, `orixás: ${(q.orixas || []).join(', ')}`, `cores: ${(q.cores || []).join(', ')}`].map((l) => `  ${l}`).join('\n') : '',
    m ? `  energia (merindilogun): ${m.energy}\n  conselho: ${m.advice}\n  cuidado: ${m.shadow}` : '',
  ].filter(Boolean).join('\n');
  return { id: 'buzios', titulo: 'Búzios', fatos, base, ...(abertos >= 1 ? { livro: { tipo: 'buzios' as const, queda: abertos, orixas: q?.orixas || [] } } : {}), jogo: { tipo: 'buzios', conchas, abertos, fechados: 16 - abertos, queda: nome } };
}

// ------------------------------------------------------------------------------------- Compatibilidade
export function oraculoCompatibilidade(dados: DadosNatais, outra: DadosNatais | null, nowMs: number): PreparoOraculo | null {
  if (!outra) return null;
  const a = mapaAstral(dados.birthDate, dados.birthTime, acharCidade(dados.birthPlace)), b = mapaAstral(outra.birthDate, outra.birthTime, acharCidade(outra.birthPlace));
  const pa = (m: MapaAstral, astro: string) => m.posicoes.find((p) => p.astro === astro)!;
  const ca: any = buildConsultaSuprema({ fullName: dados.fullName, birthDate: dados.birthDate, birthTime: dados.birthTime || null, question: '' } as any);
  const cb: any = buildConsultaSuprema({ fullName: outra.fullName, birthDate: outra.birthDate, birthTime: outra.birthTime || null, question: '' } as any);
  let sin: any = null;
  try { sin = calculateLoveSynastry({ name1: dados.fullName, birthDate1: dados.birthDate, birthTime1: dados.birthTime, name2: outra.fullName, birthDate2: outra.birthDate, birthTime2: outra.birthTime } as any); } catch { sin = null; }
  const primeiro = (s: string) => s.split(' ')[0];
  const fatos: Fato[] = ['Sol', 'Lua', 'Vênus', 'Marte'].map((astro) => ({ rotulo: astro, valor: `${pa(a, astro).signo} × ${pa(b, astro).signo}`, detalhe: `${ELEMENTO_DO_SIGNO[pa(a, astro).signo]} com ${ELEMENTO_DO_SIGNO[pa(b, astro).signo]}` }));
  fatos.push({ rotulo: 'Caminho de vida', valor: `${nn(ca.numerologia?.pitagorica?.caminhoVida)} × ${nn(cb.numerologia?.pitagorica?.caminhoVida)}` });
  if (sin?.numerologicalResonance?.resonanceScore != null) fatos.push({ rotulo: 'Ressonância', valor: String(sin.numerologicalResonance.resonanceScore), detalhe: sin.numerologicalResonance.relationshipVibration });
  const cruz: string[] = [];
  for (const x of ['Sol', 'Lua', 'Vênus', 'Marte']) for (const y of ['Sol', 'Lua', 'Vênus', 'Marte']) {
    const sep = Math.abs(((pa(a, x).longitude - pa(b, y).longitude + 540) % 360) - 180);
    const asp = [['conjunção', 0, 8], ['oposição', 180, 8], ['trígono', 120, 7], ['quadratura', 90, 7], ['sextil', 60, 5]].find(([, g, o]) => Math.abs(sep - (g as number)) <= (o as number));
    if (asp) cruz.push(`${x} de ${primeiro(dados.fullName)} ${asp[0]} ${y} de ${primeiro(outra.fullName)}`);
  }
  const base = [
    cabecalho(dados, nowMs),
    `OUTRA PESSOA: ${outra.fullName} · nascimento ${outra.birthDate.split('-').reverse().join('/')}${outra.birthTime ? ` às ${outra.birthTime}` : ''} · ${idade(outra.birthDate, nowMs)} anos`,
    `MAPA DE ${dados.fullName.toUpperCase()}:`, ...textoMapaAstral(a).slice(0, 10),
    `MAPA DE ${outra.fullName.toUpperCase()}:`, ...textoMapaAstral(b).slice(0, 10),
    `Encontros entre os mapas (sinastria): ${cruz.join('; ') || 'nenhum aspecto forte entre Sol, Lua, Vênus e Marte'}`,
    `Numerologia: ${dados.fullName} caminho ${ca.numerologia?.pitagorica?.caminhoVida}, alma ${ca.numerologia?.pitagorica?.alma}; ${outra.fullName} caminho ${cb.numerologia?.pitagorica?.caminhoVida}, alma ${cb.numerologia?.pitagorica?.alma}`,
    sin ? `Ressonância numerológica ${sin.numerologicalResonance?.resonanceScore} — ${sin.numerologicalResonance?.relationshipVibration}; lição em comum: ${sin.numerologicalResonance?.karmicLessonShared}; cabala: ${sin.cabalisticAlignment?.sefira1} × ${sin.cabalisticAlignment?.sefira2} (${sin.cabalisticAlignment?.pillarDynamic})` : '',
  ].filter(Boolean).join('\n');
  return { id: 'compatibilidade', titulo: 'Compatibilidade', fatos, base };
}

// ---------------------------------------------------------------------------------- Instrução da IA
const ESTRUTURA: Record<OraculoId, string> = {
  ...ESTRUTURA_NOVOS,
  tarot: 'Leia CASA POR CASA, na ordem, um bloco para cada uma das 7 casas, com o nome da casa como título (ex.: "Quem é agora:"). Em cada casa: o que a carta mostra na vida real da pessoa, o que ela vive sem contar a ninguém e o que a carta pede. Depois: "O recado das cartas:" (o que as cartas repetem e o que estava escrito para este momento) e "Despertar:" (o chamado para mudar, com um passo prático).',
  astrologia: 'Blocos com estes títulos: "O céu do seu nascimento:" (o que o céu daquele dia escreveu para a vida da pessoa)' + ', "Essência:" (Sol), "Emoções:" (Lua; sem hora, explique os signos possíveis), "Ascendente:" (só se foi calculado: como a pessoa chega e o que os outros veem), "Mente e palavra:" (Mercúrio), "Amor:" (Vênus e a casa 7 se houver), "Desejo e coragem:" (Marte), "Sorte e provas:" (Júpiter e Saturno: onde a vida ajuda e onde cobra; o retorno de Saturno por volta dos 29 anos e dos 58 anos, se a idade passou por ele), "Sua história:" (as fases da vida até hoje pelos ciclos dos planetas: infância, juventude, idade atual), "Momento atual:" (o céu de hoje sobre o mapa) e "Despertar:".',
  numerologia: 'Blocos com estes títulos: "Seu número de destino:" (o caminho de vida e o que a alma veio aprender), "Talento:" (expressão), "Desejo da alma:", "Como os outros veem:" (personalidade), "Sua história:" (os pináculos e desafios fase por fase, do nascimento até a idade atual, explicando o que cada fase trouxe e por que), "Karma:" (lições e dívidas: o que se repete na vida e por quê), "Onde errou e onde vai acertar:", "Este ano:" (ano, mês e dia pessoal) e "Despertar:".',
  cabala: 'Blocos com estes títulos: "Seu anjo guardião:" (quem é, o dom e a proteção que esse anjo dá pela tradição dos 72 anjos), "Coro e arcanjo:", "Sua esfera na Árvore da Vida:" (a sephirah: luz e sombra na vida da pessoa), "O que estava escrito:" (a missão da alma antes de nascer), "Por que as coisas acontecem:" (o aprendizado por trás das dores), "Como chamar o anjo:" (a oração ao anjo da guarda que vier no trecho do livro, com a orientação que ele dá; sem inventar oração, vela, cor, dia nem salmo) e "Despertar:".',
  odu: 'Blocos com estes títulos: "O opelê de agora:" (o odù que caiu agora, o nome dele na tradição e o recado para o momento; deixe claro que o odù se conhece jogando, não pela data), "O que estava escrito:" (na tradição de Ifá, Orí escolhe o destino antes de nascer: o que este odù revela disso para esta pessoa), "As duas pernas:" (como as duas forças se juntam; se for Méjì, a força dobrada), "O que o odù conta:" (os ensinamentos e as histórias do livro deste odù, contados com as suas palavras e ligados à vida da pessoa), "Orixás e forças:", "Caminhos abertos:", "Caminhos fechados:" (todos os avisos e perigos que o trecho do livro traz para este odù, sem deixar nenhum de fora, e o que evitar), "O ebó do livro:" (só se o trecho do livro trouxer ebó: diga o que o livro indica e que deve ser feito por babalawo de confiança; se não trouxer, não escreva este bloco) e "Despertar:". Comece com o bloco "Saudação:" se vier a reza (REZA) do odù no trecho do livro ou um oríkì: copie em iorubá, exatamente como está, de 2 a 4 linhas, e diga em português o que significam; sem reza nem oríkì nos dados, não escreva este bloco. Não invente ẹsẹ (versos), itàn (histórias), ebó nem nomes de odù: use só o que veio nos dados e no trecho do livro.',
  buzios: 'Blocos com estes títulos: "A queda:" (quantos abertos e o que a queda significa), "Quem fala:" (os orixás da queda), "O recado:" (o que a queda diz da vida agora, pelo livro, com os avisos dela), "Luz:", "Sombra:", "Com quem pode contar:" (o tipo de pessoa e de força espiritual que ajuda, pelo que a queda mostra), "Cores e proteção:", "O ebó do livro:" (só se o trecho do livro trouxer ebó, banho ou oferenda: diga o que o livro indica e que deve ser feito pelo pai ou mãe de santo de confiança; se não trouxer, não escreva este bloco) e "Despertar:". Comece com o bloco "Saudação:" se vier a saudação da queda no trecho do livro ou um oríkì do orixá: copie exatamente como está, de 2 a 4 linhas, e diga em português o que significam; sem saudação nem oríkì nos dados, não escreva este bloco. Não invente saudação, oríkì, ebó, banho nem trabalho: use só o que veio no trecho do livro.',
  compatibilidade: 'Blocos com estes títulos: "Atração:" (Vênus e Marte), "Emoções:" (as Luas), "Essência:" (os Sóis), "Encontros entre os mapas:" (os aspectos entre eles), "Números do casal:", "Cabala do casal:" (a sefirá e o anjo de cada um), "Pontos fortes:", "Pontos de atrito:", "O que estava escrito:" (o aprendizado que um veio trazer ao outro) e "Despertar:" (realista: diga se combina, o que precisa para dar certo e o que pode destruir).',
};

const REGRAS = `REGRAS DE OURO
- Use SOMENTE os dados calculados que vêm abaixo e os trechos dos livros, quando vierem. O sentido é o dos TRECHOS DOS LIVROS DA CASA: se o significado pronto discordar do livro, vale o livro. Traga para a leitura o que o livro ensina, com as suas palavras. Nunca invente signo, grau, casa, número, carta, anjo, odù, queda, orixá ou ebó. Se faltar um dado (hora, cidade), diga com naturalidade o que ele mostraria.
- Reza, oração, vela, banho, oferenda, cor e qualquer ritual: só o que estiver escrito nos trechos do livro. Se o livro não trouxer, o passo prático é de atitude (uma conversa, uma decisão, um hábito), nunca um ritual criado por você: nada de escrever em papel, dobrar, rasgar, queimar, jogar fora ou declarar em voz alta.
- Proibição, preceito e lugar a evitar: só os que o livro traz.
- Ebó: diga os itens com os nomes e as quantidades que o livro dá, sem trocar por palavra mais leve nem resumir, onde se entrega e em que hora; e que é feito por sacerdote.
- Fale DIRETAMENTE com a pessoa, de "você", chamando pelo primeiro nome de vez em quando. Esta leitura será enviada a ela.
- Tudo aqui é real: nunca escreva "simbólico", "simbolicamente", "símbolo", "metáfora" nem palavra parecida para falar de carta, odù, orixá, anjo, morte ou renascimento.
- Escreva com TODOS os acentos e cedilhas do português (você, não, coração, é).
- Português do Brasil muito fácil: frases curtas, palavras do dia a dia. Quando usar um termo da tradição (odù, sephirah, Méjì, ascendente), explique em poucas palavras na mesma frase. Quem nunca estudou entende; quem estuda reconhece a tradição.
- PROFUNDO e PESSOAL: fale da vida real (infância, família, amor, dinheiro, trabalho, amizades, fé), do que ela provavelmente viveu, sente e esconde. Nada de frase genérica que serviria para qualquer um.
- Faça a pessoa parar e pensar: mostre por que as coisas acontecem, o padrão que se repete, onde errou e onde vai acertar, com quem pode contar. Mostre que antes de nascer já havia um caminho e um aprendizado escritos, e que a espiritualidade cobra o alinhamento com esse destino. Toque a alma e desperte a vontade de mudar.
- Com amor e verdade: mostre luz e sombra com respeito. Não dê garantia sobre dinheiro, saúde ou justiça. Para saúde, oriente procurar médico; para decisões sérias, pensar com calma.
- ${AVISOS_DO_LIVRO}
- Respeite as tradições: astrologia tropical; numerologia pitagórica; cabala dos 72 anjos; Ifá e búzios com respeito ao culto (não substitui o babalawo nem o pai ou a mãe de santo).
- Formato: sem markdown (nada de #, *, listas com traço ou negrito). Cada bloco começa numa linha nova com um título curto seguido de dois-pontos (só letras e espaços no título, até 30 letras). Linha em branco entre os blocos.`;

export function promptOraculo(id: OraculoId, p: { nowMs: number; nomeDono: string | null }): string {
  return `Você é o CIGANO da Magia do Tarot — o Reino Encantado das Cartas. Você é HOMEM: fale sempre no masculino.
Você está escrevendo a leitura completa de UM oráculo (${[...ORACULOS, ...NOVOS_ORACULOS].find((o) => o.id === id)!.titulo}) para a pessoa que veio consultar${p.nomeDono ? ` com o Cigano ${p.nomeDono}` : ''}. Agora é ${agoraBrasilia(p.nowMs)} (Brasília).

${REGRAS}
- Tamanho: entre ${NOVOS_ORACULOS.some((o) => o.id === id) ? '450 e 900' : '800 e 1300'} palavras.

ESTRUTURA
${ESTRUTURA[id]}`;
}

/** A mensagem final do Cigano: junta os 7 oráculos numa só história. */
export function promptMensagemFinal(p: { nowMs: number; nomeDono: string | null }): string {
  return `Você é o CIGANO da Magia do Tarot — o Reino Encantado das Cartas. Você é HOMEM: fale sempre no masculino.
Você acabou de abrir os oráculos para a pessoa${p.nomeDono ? ` (atendimento do Cigano ${p.nomeDono})` : ''}. Agora escreva a MENSAGEM FINAL DO CIGANO, que fecha a consulta e une tudo numa só história. Agora é ${agoraBrasilia(p.nowMs)} (Brasília).

${REGRAS}
- Se os oráculos deram aviso forte do livro, repita o aviso e o caminho para cuidar dele: não deixe de fora nem amenize no fechamento.
- Orixá, força, cor, número, odù, carta e anjo: cite só os que estão nas leituras abaixo ou no trecho do livro.
- Use o que os oráculos disseram (vêm abaixo). Quando dois ou mais oráculos disserem a mesma coisa, diga isso: é a confirmação.
- Tamanho: entre 700 e 1100 palavras.

ESTRUTURA
Blocos com estes títulos: "Antes de você nascer:" (o caminho e o aprendizado escritos), "Sua história até hoje:" (do nascimento até agora, as fases e por que aconteceram), "O que se repete:" (o padrão que os oráculos mostram), "Onde errou:", "Onde vai acertar:", "Com quem pode contar:", "Sua espiritualidade:" (anjo, orixás, guias e como se fortalecer), "O que a vida está cobrando agora:" e "Despertar:" (a mensagem final para a alma, que dá vontade de mudar, com três passos simples para começar hoje).`;
}
