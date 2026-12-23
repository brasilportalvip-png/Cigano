/**
 * Formato do arquivo privado dos livros e o trecho que vai para a IA.
 * O arquivo não fica no repositório: o servidor baixa do Firebase Storage (ver serverlib/services/livrosCigano.ts).
 *   ifa["D-E"]   → odù de Ifá com perna direita D e esquerda E (1 = Ogbè … 16 = Òfún, na ordem de MEJIS)
 *   buzios["N"]  → queda com N búzios abertos (1 = Òkànràn … 16 = Àlàáfíà)
 *   orikis       → saudações do livro Rezos y Cantos de Osha e Ifá (Ifakayode): iorubá + tradução em espanhol,
 *                  por Méjì (1–16) e por orixá (nome sem acento, em maiúsculas: OGUM, OXUM, XANGO…).
 *                  Ficam de fora os oríkìs que o livro diz que não são para cerimônia pública.
 */
export interface SecaoLivro { nome: string; texto: string }
export interface Oriki { titulo: string; yoruba: string; espanhol: string }
export interface LivrosCigano {
  versao: number;
  fonte: { ifa: string; buzios: string; orikis?: string };
  ifa: Record<string, SecaoLivro>;
  buzios: Record<string, SecaoLivro>;
  orikis?: { meji: Record<string, Oriki[]>; orixa: Record<string, Oriki[]> };
}
export type ChaveLivro =
  | { tipo: 'ifa'; direita: number; esquerda: number; orixas?: string[] }
  | { tipo: 'buzios'; queda: number; orixas?: string[] };

/** Tamanho máximo do trecho (o maior odù do livro passa de 30 mil letras). */
export const MAX_TRECHO = 24_000;

function cortar(texto: string): string {
  if (texto.length <= MAX_TRECHO) return texto;
  const corte = texto.lastIndexOf('\n', MAX_TRECHO);
  return `${texto.slice(0, corte > MAX_TRECHO * 0.8 ? corte : MAX_TRECHO)}\n[…o livro continua]`;
}

const AVISO = 'Use este trecho como a base da leitura: escreva com as suas palavras, sem copiar frases inteiras. '
  + 'Se o trecho traz ebó, cite o ebó como o livro indica, dizendo que vem do livro e que deve ser feito por babalawo ou zelador de confiança. '
  + 'Se o livro trouxer aviso (morte, doença, feitiço, traição), dê o aviso como recado do jogo e o caminho para cuidar dele, sem afirmar como fato certo.';

export function trechoDoLivroIfa(livros: LivrosCigano, direita: number, esquerda: number, orixas?: string[]): string {
  const s = livros.ifa?.[`${direita}-${esquerda}`];
  if (!s?.texto) return '';
  const oriki = orikisDoJogo(livros, { meji: direita === esquerda ? direita : undefined, orixas });
  return `TRECHO DO LIVRO ${livros.fonte?.ifa || 'Dice Ifá'} — odù ${s.nome}:\n${AVISO}\n\n${cortar(s.texto)}${oriki ? `\n\n${oriki}` : ''}`;
}

export function trechoDoLivroBuzios(livros: LivrosCigano, queda: number, orixas?: string[]): string {
  const s = livros.buzios?.[String(queda)];
  if (!s?.texto) return '';
  const oriki = orikisDoJogo(livros, { orixas });
  return `TRECHO DO LIVRO ${livros.fonte?.buzios || 'apostila de búzios'} — queda ${queda}, ${s.nome}:\n${AVISO}\n\n${cortar(s.texto)}${oriki ? `\n\n${oriki}` : ''}`;
}

/** Nome do orixá como chave do livro: sem acento, sem espaço, maiúsculo (Ògún → OGUN, Oxóssi → OXOSSI). */
export function chaveOrixa(nome: string): string {
  return String(nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/gi, '').toUpperCase();
}

const AVISO_ORIKI = 'Use na abertura da leitura, no bloco "Saudação:". Copie em iorubá, exatamente como está, de 2 a 4 linhas de um oríkì, '
  + 'e logo depois diga em português simples o que elas significam (a tradução vem em espanhol: passe para o português). Não invente oríkì.';

/** Oríkìs da tradição para o resultado: o do Méjì (quando o odù é Méjì) e os dos orixás que falam (até 2, sem repetir). */
export function orikisDoJogo(livros: LivrosCigano, p: { meji?: number; orixas?: string[] }): string {
  const o = livros.orikis;
  if (!o) return '';
  const partes: string[] = [];
  const bloco = (rotulo: string, k: Oriki) => `${rotulo}${k.titulo ? ` (${k.titulo})` : ''}:\n${k.yoruba}\nTradução do livro (espanhol):\n${k.espanhol}`;
  if (p.meji && o.meji?.[String(p.meji)]?.[0]) partes.push(bloco(`Oríkì do odù Méjì`, o.meji[String(p.meji)][0]));
  const vistos = new Set<Oriki>();
  for (const nome of p.orixas || []) {
    const k = o.orixa?.[chaveOrixa(nome)]?.[0];
    if (!k || vistos.has(k)) continue;
    vistos.add(k);
    partes.push(bloco(`Oríkì de ${nome}`, k));
    if (vistos.size >= 2) break;
  }
  if (!partes.length) return '';
  return `ORÍKÌS DO LIVRO ${livros.fonte?.orikis || 'Rezos y Cantos de Osha e Ifá (Ifakayode)'}:\n${AVISO_ORIKI}\n\n${partes.join('\n\n')}`;
}
