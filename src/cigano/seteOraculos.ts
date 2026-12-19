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
import { mapaAstral, ELEMENTO_DO_SIGNO, type MapaAstral } from '../oraculos/efemerides.js';
import { desenhoOdu, lancarOpele, oduDeNascimento, oduIfa, textoDoMeji } from '../oraculos/ifa.js';
import { ANO_PESSOAL, type DadosNatais } from './natal.js';
import type { CartaCigano } from './metodo.js';
import { agoraBrasilia } from './persona.js';

export const ORACULOS = [
  { id: 'tarot', titulo: 'Tarô de Thoth', subtitulo: 'Sete cartas abertas agora para a vida da pessoa' },
  { id: 'astrologia', titulo: 'Astrologia', subtitulo: 'O céu do dia do nascimento: Sol, Lua e planetas' },
  { id: 'numerologia', titulo: 'Numerologia', subtitulo: 'Os números do nome e da data' },
  { id: 'cabala', titulo: 'Cabala', subtitulo: 'O anjo guardião e a esfera da Árvore da Vida' },
  { id: 'odu', titulo: 'Odù de Ifá', subtitulo: 'Odù de nascimento e opelê lançado agora (256 caminhos)' },
  { id: 'buzios', titulo: 'Búzios', subtitulo: '16 búzios jogados agora' },
  { id: 'compatibilidade', titulo: 'Compatibilidade', subtitulo: 'Os dois mapas lado a lado' },
] as const;
export type OraculoId = (typeof ORACULOS)[number]['id'];
export const ORACULO_IDS = ORACULOS.map((o) => o.id) as OraculoId[];

export interface Fato { rotulo: string; valor: string; detalhe?: string }
export type JogoVisual =
  | { tipo: 'cartas'; cartas: Array<{ casa: string; id: string; nome: string; imagem?: string }> }
  | { tipo: 'buzios'; conchas: boolean[]; abertos: number; fechados: number; queda: string }
  | { tipo: 'opele'; nascimento: { nome: string; conta: string; marcas: number[] }; jogo: { nome: string; marcas: number[]; numero: number; desenho: string[] } };

export interface PreparoOraculo { id: OraculoId; titulo: string; fatos: Fato[]; jogo?: JogoVisual; base: string }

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

function idade(birthDate: string, nowMs: number): number {
  const [y, m, d] = birthDate.split('-').map(Number);
  const hoje = new Date(nowMs - 3 * 3_600_000);
  let a = hoje.getUTCFullYear() - y;
  if (hoje.getUTCMonth() + 1 < m || (hoje.getUTCMonth() + 1 === m && hoje.getUTCDate() < d)) a--;
  return a;
}

function cabecalho(dados: DadosNatais, nowMs: number): string {
  return `CONSULENTE: ${dados.fullName} · nascimento ${dados.birthDate.split('-').reverse().join('/')}${dados.birthTime ? ` às ${dados.birthTime}` : ' (hora não informada)'} · ${idade(dados.birthDate, nowMs)} anos · consulta em ${agoraBrasilia(nowMs)}`;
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
    'Ascendente e casas: não calculados (sem a cidade de nascimento).',
  ];
}

export function oraculoAstrologia(dados: DadosNatais, nowMs: number): PreparoOraculo {
  const m = mapaAstral(dados.birthDate, dados.birthTime);
  const fatos: Fato[] = m.posicoes.map((p) => ({
    rotulo: p.astro,
    valor: p.astro === 'Lua' && !m.horaConhecida && m.luaPossivel.length > 1 ? m.luaPossivel.join(' ou ') : `${p.signo} ${p.grau}°${p.retrogrado ? ' ℞' : ''}`,
    detalhe: SENTIDO_ASTRO[p.astro],
  }));
  fatos.push({ rotulo: 'Lua do nascimento', valor: m.fase.nome, detalhe: m.fase.sentido });
  fatos.push({ rotulo: 'Elemento forte', valor: m.elementoDominante, detalhe: `falta ${m.elementoFraco}` });
  const ceuHoje = mapaAstral(new Date(nowMs - 3 * 3_600_000).toISOString().slice(0, 10), new Date(nowMs - 3 * 3_600_000).toISOString().slice(11, 16));
  const base = [
    cabecalho(dados, nowMs),
    'MAPA DO NASCIMENTO (posições reais calculadas; zodíaco tropical; horário de Brasília):',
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
  const kar = n.karma || {}, cab = n.cabalistico || {}, hum = n.analiseHumana || {}, fav = n.favoraveis || {};
  const caminho1 = (() => { let x = Number(p.caminhoVida) || 0; while (x > 9) x = String(x).split('').map(Number).reduce((a, b) => a + b, 0); return x; })();
  const fimPrimeiro = 36 - caminho1;
  const interp = (k: string) => (it[k] ? `luz: ${it[k].luz} | sombra: ${it[k].sombra} | missão: ${it[k].missao}` : '');
  const fatos: Fato[] = [
    { rotulo: 'Caminho de vida', valor: nn(p.caminhoVida), detalhe: it.caminhoVida?.luz },
    { rotulo: 'Expressão', valor: nn(p.expressao), detalhe: it.expressao?.luz },
    { rotulo: 'Alma', valor: nn(p.alma), detalhe: it.alma?.luz },
    { rotulo: 'Personalidade', valor: nn(p.personalidade), detalhe: it.personalidade?.luz },
    { rotulo: 'Destino', valor: nn(p.destino) },
    { rotulo: 'Maturidade', valor: nn(p.maturidade) },
    { rotulo: 'Ano pessoal', valor: nn(cic.anoPessoal), detalhe: ANO_PESSOAL[Number(cic.anoPessoal)] },
    { rotulo: 'Lições kármicas', valor: (kar.licoesKarmicas || []).join(', ') || 'nenhuma' },
    { rotulo: 'Dívidas kármicas', valor: (kar.dividasKarmicas || []).join(', ') || 'nenhuma' },
    { rotulo: 'Pináculos', valor: [pin.primeiro, pin.segundo, pin.terceiro, pin.quarto].map(nn).join(' · ') },
    { rotulo: 'Desafios', valor: [des.primeiro, des.segundo, des.terceiro, des.quarto].map(nn).join(' · ') },
  ];
  const base = [
    cabecalho(dados, nowMs),
    'NUMEROLOGIA PITAGÓRICA (calculada do nome completo e da data):',
    `Caminho de vida ${p.caminhoVida} — ${interp('caminhoVida')}`,
    `Expressão ${p.expressao} — ${interp('expressao')}`,
    `Alma (motivação) ${p.alma} — ${interp('alma')}`,
    `Personalidade ${p.personalidade} — ${interp('personalidade')}`,
    `Destino ${p.destino} — ${interp('destino')}`,
    `Maturidade ${p.maturidade}`,
    `Ciclos: ano pessoal ${cic.anoPessoal} (${ANO_PESSOAL[Number(cic.anoPessoal)] || ''}), mês pessoal ${cic.mesPessoal}, dia pessoal ${cic.diaPessoal}`,
    `Pináculos (fases da vida): 1º ${pin.primeiro} (do nascimento até ${fimPrimeiro} anos), 2º ${pin.segundo} (${fimPrimeiro + 1}–${fimPrimeiro + 9}), 3º ${pin.terceiro} (${fimPrimeiro + 10}–${fimPrimeiro + 18}), 4º ${pin.quarto} (de ${fimPrimeiro + 19} em diante). Idade atual: ${idade(dados.birthDate, nowMs)} anos.`,
    `Desafios nas mesmas fases: ${des.primeiro}, ${des.segundo}, ${des.terceiro}, ${des.quarto}`,
    `Lições kármicas (números que faltam no nome): ${(kar.licoesKarmicas || []).join(', ') || 'nenhuma'} · Dívidas kármicas: ${(kar.dividasKarmicas || []).join(', ') || 'nenhuma'}`,
    `Cabalístico: número oculto ${cab.numeroOculto}, missão espiritual ${cab.missaoEspiritual}, tendência oculta ${cab.tendenciaOculta}, força espiritual ${cab.forcaEspiritual}`,
    `Leitura humana: amor — ${hum.potencialAmoroso || '—'}; dinheiro — ${hum.potencialFinanceiro || '—'}; autossabotagem — ${hum.autoSabotagem || '—'}`,
    `Favoráveis: cor ${fav.cor}, dia ${fav.dia}, número ${fav.numero}, elemento ${fav.elemento}`,
  ].join('\n');
  return { id: 'numerologia', titulo: 'Numerologia', fatos, base };
}

// ---------------------------------------------------------------------------------------------- Cabala
export function oraculoCabala(dados: DadosNatais, nowMs: number): PreparoOraculo {
  const cab: any = calculateCabala(dados.birthDate);
  const c: any = buildConsultaSuprema({ fullName: dados.fullName, birthDate: dados.birthDate, birthTime: dados.birthTime || null, question: '' } as any);
  const seph = c.cabala?.cabala?.sephirah || {};
  const anjo = cab.guardianAngel || {};
  const fatos: Fato[] = [
    { rotulo: 'Anjo guardião', valor: `${nn(anjo.name)} (nº ${nn(anjo.number)} dos 72)`, detalhe: anjo.period ? `período ${anjo.period}` : undefined },
    { rotulo: 'Coro angelical', valor: nn(anjo.choir || cab.angelicChoir) },
    { rotulo: 'Arcanjo do coro', valor: nn(anjo.archangel) },
    { rotulo: 'Sephirah', valor: seph.nome ? `${seph.nome} (${seph.traducao})` : nn(cab.sephirahName), detalhe: seph.luz },
    { rotulo: 'Arcanjo regente', valor: nn(cab.rulingArchangel) },
    { rotulo: 'Atributo divino', valor: nn(cab.divineAttribute) },
  ];
  const base = [
    cabecalho(dados, nowMs),
    'CABALA (anjo pelo período do nascimento, entre os 72 anjos do Shem HaMephorash; sephirah pela data):',
    `Anjo guardião: ${anjo.name}, número ${anjo.number} dos 72, coro dos ${anjo.choir}, arcanjo ${anjo.archangel}, período ${anjo.period}`,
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
  const nasc = oduDeNascimento(dados.birthDate);
  const { odu, marcas } = lancarOpele(rand);
  const nascOdu = oduIfa(nasc.meji, nasc.meji);
  const tN = textoDoMeji(nasc.meji), tD = textoDoMeji(odu.direita), tE = textoDoMeji(odu.esquerda);
  const fatos: Fato[] = [
    { rotulo: 'Odù de nascimento', valor: nascOdu.nome, detalhe: `pela data: ${nasc.conta}` },
    { rotulo: 'Opelê lançado agora', valor: odu.nome, detalhe: `caminho ${odu.numero} de 256` },
    { rotulo: 'Perna direita (manda)', valor: odu.direita.nome, detalhe: tD?.significado },
    { rotulo: 'Perna esquerda', valor: odu.esquerda.nome, detalhe: tE?.significado },
    { rotulo: 'Orixás e forças', valor: [...new Set([...(tN?.orixas || []), ...(tD?.orixas || [])])].slice(0, 6).join(', ') || '—' },
  ];
  const base = [
    cabecalho(dados, nowMs),
    'ODÙ DE IFÁ',
    `1) ODÙ DE NASCIMENTO (pela data, método numerológico popular — soma dos dígitos de DD/MM/AAAA até 1–16: ${nasc.conta}): ${nascOdu.nome}`,
    textoOdu(tN),
    `2) OPELÊ LANÇADO AGORA (8 metades, sorteio real): ${odu.nome} — caminho ${odu.numero} dos 256${odu.meji ? ' (Méjì: as duas pernas iguais, força dobrada)' : ' (Ọmọ Odù: perna direita manda, esquerda completa)'}`,
    `Desenho (esquerda | direita): ${desenhoOdu(odu).join(' / ')}`,
    `Perna direita — ${odu.direita.nome}:`, textoOdu(tD),
    ...(odu.meji ? [] : [`Perna esquerda — ${odu.esquerda.nome}:`, textoOdu(tE)]),
  ].join('\n');
  return { id: 'odu', titulo: 'Odù de Ifá', fatos, base, jogo: { tipo: 'opele', nascimento: { nome: nascOdu.nome, conta: nasc.conta, marcas: [...nasc.meji.marcas, ...nasc.meji.marcas] }, jogo: { nome: odu.nome, marcas, numero: odu.numero, desenho: desenhoOdu(odu) } } };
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
  return { id: 'buzios', titulo: 'Búzios', fatos, base, jogo: { tipo: 'buzios', conchas, abertos, fechados: 16 - abertos, queda: nome } };
}

// ------------------------------------------------------------------------------------- Compatibilidade
export function oraculoCompatibilidade(dados: DadosNatais, outra: DadosNatais | null, nowMs: number): PreparoOraculo | null {
  if (!outra) return null;
  const a = mapaAstral(dados.birthDate, dados.birthTime), b = mapaAstral(outra.birthDate, outra.birthTime);
  const pa = (m: MapaAstral, astro: string) => m.posicoes.find((p) => p.astro === astro)!;
  const ca: any = buildConsultaSuprema({ fullName: dados.fullName, birthDate: dados.birthDate, birthTime: dados.birthTime || null, question: '' } as any);
  const cb: any = buildConsultaSuprema({ fullName: outra.fullName, birthDate: outra.birthDate, birthTime: outra.birthTime || null, question: '' } as any);
  const oa = oduDeNascimento(dados.birthDate), ob = oduDeNascimento(outra.birthDate);
  let sin: any = null;
  try { sin = calculateLoveSynastry({ name1: dados.fullName, birthDate1: dados.birthDate, birthTime1: dados.birthTime, name2: outra.fullName, birthDate2: outra.birthDate, birthTime2: outra.birthTime } as any); } catch { sin = null; }
  const primeiro = (s: string) => s.split(' ')[0];
  const fatos: Fato[] = ['Sol', 'Lua', 'Vênus', 'Marte'].map((astro) => ({ rotulo: astro, valor: `${pa(a, astro).signo} × ${pa(b, astro).signo}`, detalhe: `${ELEMENTO_DO_SIGNO[pa(a, astro).signo]} com ${ELEMENTO_DO_SIGNO[pa(b, astro).signo]}` }));
  fatos.push({ rotulo: 'Caminho de vida', valor: `${nn(ca.numerologia?.pitagorica?.caminhoVida)} × ${nn(cb.numerologia?.pitagorica?.caminhoVida)}` });
  fatos.push({ rotulo: 'Odù de nascimento', valor: `${oa.meji.nome} × ${ob.meji.nome}` });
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
    `Odù de nascimento: ${oa.meji.nome} × ${ob.meji.nome}`,
  ].filter(Boolean).join('\n');
  return { id: 'compatibilidade', titulo: 'Compatibilidade', fatos, base };
}

// ---------------------------------------------------------------------------------- Instrução da IA
const ESTRUTURA: Record<OraculoId, string> = {
  tarot: 'Leia CASA POR CASA, na ordem (um bloco para cada uma das 7 casas, com o nome da casa como título), ligando a carta ao foco da casa e à vida real da pessoa. Depois escreva "Síntese das cartas:" juntando tudo (o que as cartas repetem, o recado principal) e "Conselho do Cigano:".',
  astrologia: 'Escreva blocos com estes títulos: "Essência:" (Sol), "Emoções:" (Lua; se a hora não foi dada e a Lua tem dois signos possíveis, explique os dois jeitos), "Mente e palavra:" (Mercúrio), "Amor e prazer:" (Vênus), "Desejo e ação:" (Marte), "Sorte e provas:" (Júpiter e Saturno), "Elementos:" (o que sobra e o que falta), "Aspectos:" (os encontros mais fortes e o que eles causam), "Momento atual:" (céu de hoje comparado ao mapa) e "Conselho do Cigano:".',
  numerologia: 'Escreva blocos com estes títulos: "Caminho de vida:", "Talento:" (expressão), "Desejo da alma:", "Como os outros veem:" (personalidade), "Destino e maturidade:", "Fase da vida:" (o pináculo e o desafio da idade atual, dizendo a idade), "Karma:" (lições e dívidas), "Ano pessoal:" (o que este ano pede, mês e dia) e "Conselho do Cigano:".',
  cabala: 'Escreva blocos com estes títulos: "Anjo guardião:" (quem é, o dom e a proteção que esse anjo dá pela tradição dos 72 anjos), "Coro e arcanjo:", "Sephirah:" (a esfera da Árvore da Vida, luz e sombra na vida da pessoa), "Missão da alma:", "Como chamar o anjo:" (dia, vela, cor, oração simples; cite o salmo tradicional do anjo SÓ se tiver certeza) e "Conselho do Cigano:".',
  odu: 'Escreva blocos com estes títulos: "Odù de nascimento:" (o que esse odù diz do destino, explicando que é pela data), "Opelê de agora:" (o odù que caiu agora e o recado dele para o momento), "Perna direita e perna esquerda:" (como as duas forças se juntam; se for Méjì, a força dobrada), "Orixás e forças:", "Caminhos abertos:", "Caminhos fechados:" (os perigos e o que evitar) e "Conselho do Cigano:". Não prescreva ebó, sacrifício ou ritual específico: diga que isso o babalawo confirma no jogo presencial. Não invente ẹsẹ (versos) nem nomes de odù.',
  buzios: 'Escreva blocos com estes títulos: "A queda:" (quantos abertos e o que a queda significa), "Quem fala:" (os orixás da queda), "O recado:" (o que a queda diz da vida agora), "Luz:", "Sombra:", "Cores e proteção:" e "Conselho do Cigano:". Não prescreva ebó nem trabalho específico.',
  compatibilidade: 'Escreva blocos com estes títulos: "Atração:" (Vênus e Marte), "Emoções:" (as Luas), "Essência:" (os Sóis), "Encontros entre os mapas:" (os aspectos entre eles), "Números do casal:", "Odùs do casal:", "Pontos fortes:", "Pontos de atrito:" e "Conselho do Cigano:" (realista: diga se combina, o que precisa para dar certo e o que pode destruir).',
};

export function promptOraculo(id: OraculoId, p: { nowMs: number; nomeDono: string | null }): string {
  return `Você é o CIGANO da Magia do Tarot — o Reino Encantado das Cartas. Você é HOMEM: fale sempre no masculino.
Você está escrevendo a leitura completa de UM oráculo (${ORACULOS.find((o) => o.id === id)!.titulo}) para o Cigano${p.nomeDono ? ` ${p.nomeDono}` : ''}, que vai usar esta leitura para entender e decifrar a pessoa no atendimento. Agora é ${agoraBrasilia(p.nowMs)} (Brasília).

REGRAS DE OURO
- Use SOMENTE os dados calculados que vêm abaixo. Nunca invente signo, grau, número, carta, anjo, odù, queda ou orixá. Se faltar um dado, diga que falta.
- Seja PROFUNDO e PERSONALIZADO: fale da vida real desta pessoa (amor, família, dinheiro, trabalho, saúde emocional, espiritualidade), com exemplos concretos do que ela provavelmente vive, sente e esconde. Chame a pessoa pelo primeiro nome.
- Mostre luz e sombra com honestidade e respeito. Nada de frases genéricas que serviriam para qualquer um.
- Português do Brasil simples e direto, frases curtas, sem termos técnicos sem explicar. Sem markdown: nada de #, *, listas com traço ou negrito.
- Cada bloco começa numa linha nova com um título curto seguido de dois-pontos (só letras e espaços no título, até 30 letras). Ex.: "Essência: ...". Deixe uma linha em branco entre os blocos.
- Tamanho: entre 600 e 1000 palavras.
- Respeite as tradições: astrologia tropical; numerologia pitagórica; cabala dos 72 anjos; Ifá (odùs) e búzios com respeito ao culto. Não substitua o babalawo nem o pai ou mãe de santo.

ESTRUTURA
${ESTRUTURA[id]}`;
}
