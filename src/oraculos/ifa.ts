/**
 * Ifá: os 16 Odù Méjì na ordem de senioridade, os sinais do opelê e os 256 caminhos (Méjì + Ọmọ Odù).
 * - Jogo do opelê: 8 metades lançadas na hora (sorteio criptográfico), 4 na perna direita e 4 na esquerda.
 * - Odù de nascimento pela data: método popular brasileiro (soma dos dígitos da data até 1–16); o número
 *   é a QUEDA do merindilogun (1 Òkànràn … 16 Àlàáfíà). Quando esse odù existe também em Ifá com o mesmo
 *   nome, o Méjì correspondente é mostrado. Não substitui o jogo do babalawo; é a leitura da data.
 * Os textos de cada Odù vêm das traduções do dono (oráculo odu-supremo).
 */
import crypto from 'crypto';
import { ODUS } from './odu-supremo.js';

/** Sinal de cada perna, de cima para baixo: 1 = um traço (I), 2 = dois traços (II). */
export interface MejiIfa {
  ordem: number;
  nome: string;
  marcas: [1 | 2, 1 | 2, 1 | 2, 1 | 2];
  chaveTexto: string;
}

export const MEJIS: MejiIfa[] = [
  { ordem: 1, nome: 'Ogbè', marcas: [1, 1, 1, 1], chaveTexto: 'EJIOGBE' },
  { ordem: 2, nome: 'Ọ̀yẹ̀kú', marcas: [2, 2, 2, 2], chaveTexto: 'OYEKU' },
  { ordem: 3, nome: 'Ìwòrì', marcas: [2, 1, 1, 2], chaveTexto: 'IWORI' },
  { ordem: 4, nome: 'Òdí', marcas: [1, 2, 2, 1], chaveTexto: 'ODI' },
  { ordem: 5, nome: 'Ìrosùn', marcas: [1, 1, 2, 2], chaveTexto: 'IROSUN' },
  { ordem: 6, nome: 'Ọ̀wọ́nrín', marcas: [2, 2, 1, 1], chaveTexto: 'OWANRIN' },
  { ordem: 7, nome: 'Ọ̀bàrà', marcas: [1, 2, 2, 2], chaveTexto: 'OBARA' },
  { ordem: 8, nome: 'Ọ̀kànràn', marcas: [2, 2, 2, 1], chaveTexto: 'OKÀRÁN' },
  { ordem: 9, nome: 'Ògúndá', marcas: [1, 1, 1, 2], chaveTexto: 'ÒGÚNDA' },
  { ordem: 10, nome: 'Ọ̀sá', marcas: [2, 1, 1, 1], chaveTexto: 'OSA' },
  { ordem: 11, nome: 'Ìká', marcas: [2, 1, 2, 2], chaveTexto: 'EKAN' },
  { ordem: 12, nome: 'Òtúrúpọ̀n', marcas: [2, 2, 1, 2], chaveTexto: 'OLOGBON' },
  { ordem: 13, nome: 'Òtúrá', marcas: [1, 2, 1, 1], chaveTexto: 'ETURA' },
  { ordem: 14, nome: 'Ìrẹtẹ̀', marcas: [1, 1, 2, 1], chaveTexto: 'IRETE' },
  { ordem: 15, nome: 'Ọ̀ṣẹ́', marcas: [1, 2, 1, 2], chaveTexto: 'OSE' },
  { ordem: 16, nome: 'Òfún', marcas: [2, 1, 2, 1], chaveTexto: 'OFUN' },
];

export function textoDoMeji(m: MejiIfa): any {
  return (ODUS as any[]).find((o) => o.nome === m.chaveTexto) || null;
}

export function mejiPorMarcas(marcas: number[]): MejiIfa {
  const k = marcas.join('');
  const m = MEJIS.find((x) => x.marcas.join('') === k);
  if (!m) throw new Error(`Sinal inválido: ${k}`);
  return m;
}

export interface OduIfa {
  /** Perna direita (lida primeiro, a que manda). */
  direita: MejiIfa;
  /** Perna esquerda. */
  esquerda: MejiIfa;
  /** Nome do caminho: "Ogbè Méjì" ou "Ogbè Ọ̀yẹ̀kú". */
  nome: string;
  meji: boolean;
  /** Posição entre os 256 (1 = Ogbè Méjì). */
  numero: number;
}

/** Monta o Odù a partir das duas pernas. Os 16 Méjì vêm primeiro; depois os Ọmọ Odù em ordem. */
export function oduIfa(direita: MejiIfa, esquerda: MejiIfa): OduIfa {
  const meji = direita.ordem === esquerda.ordem;
  const numero = meji ? direita.ordem : 16 + (direita.ordem - 1) * 15 + (esquerda.ordem < direita.ordem ? esquerda.ordem : esquerda.ordem - 1);
  return { direita, esquerda, meji, numero, nome: meji ? `${direita.nome} Méjì` : `${direita.nome} ${esquerda.nome}` };
}

/** Os 256 caminhos de Ifá (útil para conferir a contagem). */
export function todosOsOdus(): OduIfa[] {
  const out: OduIfa[] = [];
  for (const d of MEJIS) for (const e of MEJIS) out.push(oduIfa(d, e));
  return out.sort((a, b) => a.numero - b.numero);
}

/** Lançamento do opelê: 8 metades, cada uma cai aberta (I) ou fechada (II). */
export function lancarOpele(rand: (n: number) => number = (n) => crypto.randomInt(0, n)): { odu: OduIfa; marcas: number[] } {
  const marcas = Array.from({ length: 8 }, () => (rand(2) === 0 ? 1 : 2));
  const odu = oduIfa(mejiPorMarcas(marcas.slice(0, 4)), mejiPorMarcas(marcas.slice(4)));
  return { odu, marcas };
}

/** Nome de cada queda do merindilogun (1–16), como no Candomblé. */
export const QUEDAS_MERINDILOGUN = ['Òkànràn', 'Èjìòkò', 'Ètàògúndá', 'Ìrosùn', 'Ọ̀ṣẹ́', 'Ọ̀bàrà', 'Òdí', 'Èjìonílẹ̀', 'Ọ̀sá', 'Òfún', 'Ọ̀wọ́nrín', 'Èjìlá Ṣẹ̀bọ̀rà', 'Èjìọlọ́gbọ̀n', 'Ìká', 'Ọ̀bẹ̀ògúndá', 'Àlàáfíà'];

/**
 * Méjì de Ifá que tem o mesmo nome da queda (correspondência direta). As quedas 2, 12, 13, 15 e 16
 * não têm um Méjì de mesmo nome em Ifá, então não se força correspondência.
 */
const QUEDA_PARA_MEJI: Record<number, number> = { 1: 8, 3: 9, 4: 5, 5: 15, 6: 7, 7: 4, 8: 1, 9: 10, 10: 16, 11: 6, 14: 11 };

/** Odù de nascimento pela data: soma de todos os dígitos de DD/MM/AAAA, reduzida até 1–16 (queda do merindilogun). */
export function oduDeNascimento(birthDate: string): { queda: number; nome: string; meji: MejiIfa | null; soma: number; conta: string } {
  const [y, m, d] = birthDate.split('-');
  const digitos = `${d}${m}${y}`.split('').map(Number);
  let soma = digitos.reduce((a, b) => a + b, 0);
  const passos = [`${digitos.join('+')} = ${soma}`];
  while (soma > 16) {
    const s2 = String(soma).split('').map(Number).reduce((a, b) => a + b, 0);
    passos.push(`${String(soma).split('').join('+')} = ${s2}`);
    soma = s2;
  }
  const mejiOrdem = QUEDA_PARA_MEJI[soma];
  return { queda: soma, nome: QUEDAS_MERINDILOGUN[soma - 1], meji: mejiOrdem ? MEJIS[mejiOrdem - 1] : null, soma, conta: passos.join(' → ') };
}

/** Desenho do Odù em texto (perna direita à direita, como se lê na esteira). */
export function desenhoOdu(o: OduIfa): string[] {
  const t = (n: number) => (n === 1 ? 'I ' : 'II');
  return [0, 1, 2, 3].map((i) => `${t(o.esquerda.marcas[i])}   ${t(o.direita.marcas[i])}`);
}
