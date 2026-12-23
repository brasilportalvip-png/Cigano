/**
 * Reconhece na fala o que tem nome próprio no livro (odù, carta, anjo, espírito, letra)
 * para abrir a página certa. "odu odi" é curto demais para uma busca comum achar sozinha.
 */
import { BARALHO_CIGANO } from '../../src/cigano/baralho.js';
import { LENORMAND_DECK } from '../../src/oraculos/baralhoCiganoEngine.js';
import { angelByNumber } from '../../src/oraculos/angelsEngine.js';
import { daimonByNumber } from '../../src/oraculos/daimonsEngine.js';
import { HEBREW_LETTERS } from '../../src/oraculos/hebrewLettersEngine.js';
import { ifaOdu } from '../../src/oraculos/ifaEngine.js';
import type { OracleRawResult } from '../../src/types/spiritual.js';
import { oracleBookQuestions, type BookQuestion } from './bookContextService.js';

export const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const tem = (frase: string, nome: string) => ` ${frase} `.includes(` ${nome} `);

/** Na ordem de Ifá: jeitos de escrever (sem acento) e quantos búzios abertos correspondem no jogo. */
const ODUS: Array<{ nomes: string[]; abertos: number }> = [
  { nomes: ['ejiogbe', 'eji ogbe', 'ogbe', 'ejionile', 'eji onile'], abertos: 8 },
  { nomes: ['oyeku', 'oyekun', 'ejiologbon', 'eji ologbon', 'ologbon'], abertos: 13 },
  { nomes: ['iwori', 'ejilaxebora', 'ejila xebora', 'ejilasebora', 'ejila sebora'], abertos: 12 },
  { nomes: ['odi'], abertos: 7 },
  { nomes: ['irosun', 'irossun', 'iroso'], abertos: 4 },
  { nomes: ['owonrin', 'owarin', 'owanrin', 'ojuani'], abertos: 11 },
  { nomes: ['obara'], abertos: 6 },
  { nomes: ['okanran', 'okaran', 'ocanran'], abertos: 1 },
  { nomes: ['ogunda', 'etaogunda', 'eta ogunda', 'etogunda'], abertos: 3 },
  { nomes: ['osa', 'ossa'], abertos: 9 },
  { nomes: ['ika'], abertos: 14 },
  { nomes: ['oturupon', 'oturukpon', 'ejioko', 'eji oko'], abertos: 2 },
  { nomes: ['otura', 'alafia', 'alaafia'], abertos: 16 },
  { nomes: ['irete', 'obeogunda', 'obe ogunda'], abertos: 15 },
  { nomes: ['ose', 'oxe', 'oshe'], abertos: 5 },
  { nomes: ['ofun'], abertos: 10 },
];
const NOMES_ODU = ODUS.flatMap((o, i) => o.nomes.map((nome) => ({ nome, i }))).sort((a, b) => b.nome.length - a.nome.length);

/** Os odù citados, na ordem da fala. Dois nomes seguidos são um só caminho (ex.: Ogbè Òdí). */
export function odusDaFala(frase: string): Array<{ direita: number; esquerda: number }> {
  let resto = ` ${frase} `;
  const achados: Array<{ pos: number; fim: number; i: number }> = [];
  for (const { nome, i } of NOMES_ODU) {
    for (let pos = resto.indexOf(` ${nome} `); pos >= 0; pos = resto.indexOf(` ${nome} `)) {
      achados.push({ pos, fim: pos + nome.length + 1, i });
      resto = `${resto.slice(0, pos + 1)}${'#'.repeat(nome.length)}${resto.slice(pos + 1 + nome.length)}`;
    }
  }
  achados.sort((a, b) => a.pos - b.pos);
  const lista: Array<{ direita: number; esquerda: number }> = [];
  for (let k = 0; k < achados.length; k += 1) {
    const a = achados[k];
    const b = achados[k + 1];
    if (b && b.pos === a.fim) { lista.push({ direita: a.i, esquerda: b.i }); k += 1; } else lista.push({ direita: a.i, esquerda: a.i });
  }
  return lista;
}

/** Orixá em português → a seção dele no livro, escrita sem acento (o livro usa o nome em iorubá). */
const ORIXAS: Array<{ nomes: string[]; secao: string }> = [
  { nomes: ['exu', 'esu', 'elegbara'], secao: 'esu' },
  { nomes: ['ogum', 'ogun'], secao: 'ogun' },
  { nomes: ['ossain', 'ossaim', 'osanyin'], secao: 'osanyin' },
  { nomes: ['oxossi', 'ososi'], secao: 'osoosi' },
  { nomes: ['obaluaie', 'obaluae', 'omulu', 'omolu'], secao: 'obaluaye' },
  { nomes: ['oxumare', 'osumare'], secao: 'osumare' },
  { nomes: ['xango', 'sango'], secao: 'sango' },
  { nomes: ['iroko', 'iroco'], secao: 'iroko' },
  { nomes: ['logunede', 'logun ede', 'logum ede'], secao: 'logunede' },
  { nomes: ['oxum', 'osun'], secao: 'osun' },
  { nomes: ['iansa', 'oya'], secao: 'oya' },
  { nomes: ['oba'], secao: 'oba' },
  { nomes: ['ewa'], secao: 'ewa' },
  { nomes: ['ibeji', 'ibejis'], secao: 'ibeji' },
  { nomes: ['iemanja', 'yemanja', 'yemoja'], secao: 'yemoja' },
  { nomes: ['nana', 'nana buruque'], secao: 'nana' },
  { nomes: ['oxaguia', 'oxaguian'], secao: 'osagiyan' },
  { nomes: ['oxalufa', 'oxalufan'], secao: 'osalufon' },
  { nomes: ['oxala', 'obatala'], secao: 'obatala' },
  { nomes: ['oduduwa'], secao: 'oduduwa' },
];
const LETRA: Record<string, string> = { a: 'aàáâã', e: 'eèéêẹ', i: 'iìíî', o: 'oòóôõọ', u: 'uùúû', s: 'sṣ', n: 'nǹń' };
/** Título que é esse nome, com qualquer acento do iorubá. */
export const tituloIoruba = (nome: string) =>
  new RegExp(`^${[...nome].map((l) => `${LETRA[l] ? `[${LETRA[l]}]` : l}[\\u0300-\\u036f]*`).join('')}(?=\\s*(\\(|$))`, 'i');
const RODEIO = /\b(quem|qual|que|e|eh|foi|fale|fala|falar|me|sobre|de|do|da|dos|o|a|os|orixas?|pai|mae|mais|conte|conta|explique|explica|significa|signifi(cado)?|livro|diz|ensina|no|na|seu|meu)\b/g;

/** "ogum", "quem é Oxum?", "me fale sobre Xangô": abre a seção do orixá, e não um trabalho qualquer que cita o nome. */
function perguntasDoOrixa(f: string): BookQuestion[] {
  const so = f.replace(RODEIO, ' ').replace(/\s+/g, ' ').trim();
  const o = ORIXAS.find((x) => x.nomes.includes(so) || x.nomes.includes(f));
  if (!o) return [];
  return [{ query: `As divindades ${o.secao} ${o.nomes[0]} orixá`, names: o.nomes, wholeSection: { chapter: /^As divindades \(/i, start: tituloIoruba(o.secao) }, take: 5 }];
}

const FALA_DE_CARTA = /\b(cartas?|taro|tarot|arcanos?|lamina|significa(do)?)\b/;
const raw = (r: unknown) => oracleBookQuestions(r as OracleRawResult, '');

/** Perguntas aos livros para tudo o que a fala chamou pelo nome. Vazio quando não reconhece nada. */
export function perguntasDoAssunto(texto: string, dosBuzios: (abertos: number) => OracleRawResult): BookQuestion[] {
  const f = simples(texto);
  const lista: BookQuestion[] = perguntasDoOrixa(f);
  for (const { direita, esquerda } of odusDaFala(f).slice(0, 2)) {
    lista.push(...oracleBookQuestions({ ifa: ifaOdu(direita, esquerda), ...(direita === esquerda ? dosBuzios(ODUS[direita].abertos) : {}) }, ''));
  }
  if (/\bbaralho cigano\b/.test(f)) {
    for (const c of LENORMAND_DECK) if (tem(f, simples(c.name)) || tem(f, simples(c.name).replace(/^(o|a|os|as) /, ''))) lista.push(...raw({ baralhoCigano: { cards: [{ card: c }] } }));
  } else {
    for (const c of BARALHO_CIGANO) {
      const nome = simples(c.tradicional || c.nome);
      // "Sol", "Morte", "Mundo" são palavras comuns: só valem como carta quando se fala de carta ou se diz só o nome.
      if (tem(f, nome) && (c.arcano !== 'maior' || f === nome || FALA_DE_CARTA.test(f))) lista.push(...raw({ tarotSpread: [{ card: { name: c.tradicional || c.nome } }] }));
    }
  }
  if (/\b(anjos?|genios?)\b/.test(f)) {
    for (let n = 1; n <= 72; n += 1) {
      const a = angelByNumber(n);
      if (tem(f, simples(a.name))) lista.push(...raw({ anjos: { guardiao: a, mensageiro: a } }).slice(0, 1));
    }
  }
  if (/\b(daimon|daimons|demonios?|goetia|espiritos?)\b/.test(f)) {
    for (let n = 1; n <= 72; n += 1) {
      const d = daimonByNumber(n);
      if (tem(f, simples(d.name))) lista.push(...raw({ daimon: d }));
    }
  }
  if (/\bletras?\b/.test(f)) {
    for (const letter of HEBREW_LETTERS) if (tem(f, simples(letter.name))) lista.push(...raw({ letras: [{ letter }] }));
  }
  return lista;
}
