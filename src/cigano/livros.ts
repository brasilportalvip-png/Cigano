/**
 * Formato do arquivo privado dos livros e o trecho que vai para a IA.
 * O arquivo não fica no repositório: o servidor baixa do Firebase Storage (ver serverlib/services/livrosCigano.ts).
 *   ifa["D-E"]   → odù de Ifá com perna direita D e esquerda E (1 = Ogbè … 16 = Òfún, na ordem de MEJIS)
 *   buzios["N"]  → queda com N búzios abertos (1 = Òkànràn … 16 = Àlàáfíà)
 */
export interface SecaoLivro { nome: string; texto: string }
export interface LivrosCigano {
  versao: number;
  fonte: { ifa: string; buzios: string };
  ifa: Record<string, SecaoLivro>;
  buzios: Record<string, SecaoLivro>;
}
export type ChaveLivro = { tipo: 'ifa'; direita: number; esquerda: number } | { tipo: 'buzios'; queda: number };

/** Tamanho máximo do trecho (o maior odù do livro passa de 30 mil letras). */
export const MAX_TRECHO = 24_000;

function cortar(texto: string): string {
  if (texto.length <= MAX_TRECHO) return texto;
  const corte = texto.lastIndexOf('\n', MAX_TRECHO);
  return `${texto.slice(0, corte > MAX_TRECHO * 0.8 ? corte : MAX_TRECHO)}\n[…o livro continua]`;
}

const AVISO = 'Use este trecho como a base da leitura: escreva com as suas palavras, sem copiar frases inteiras. '
  + 'Se o trecho traz ebó, cite o ebó como o livro indica, dizendo que vem do livro e que deve ser feito por babalawo ou zelador de confiança. '
  + 'Mesmo que o livro fale, nunca anuncie morte, doença grave ou feitiço: transforme isso em cuidado e proteção.';

export function trechoDoLivroIfa(livros: LivrosCigano, direita: number, esquerda: number): string {
  const s = livros.ifa?.[`${direita}-${esquerda}`];
  if (!s?.texto) return '';
  return `TRECHO DO LIVRO ${livros.fonte?.ifa || 'Dice Ifá'} — odù ${s.nome}:\n${AVISO}\n\n${cortar(s.texto)}`;
}

export function trechoDoLivroBuzios(livros: LivrosCigano, queda: number): string {
  const s = livros.buzios?.[String(queda)];
  if (!s?.texto) return '';
  return `TRECHO DO LIVRO ${livros.fonte?.buzios || 'apostila de búzios'} — queda ${queda}, ${s.nome}:\n${AVISO}\n\n${cortar(s.texto)}`;
}
