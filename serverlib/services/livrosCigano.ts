import { getApps } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';
import { trechoDoLivroIfa, trechoDoLivroBuzios, type LivrosCigano, type ChaveLivro } from '../../src/cigano/livros.js';

/**
 * Livros do Cigano (Dice Ifá e a apostila de búzios) separados por odù e por queda.
 * Ficam num arquivo PRIVADO no Firebase Storage (nunca no GitHub): só o servidor lê,
 * com a conta de serviço. As regras do Storage negam a leitura para qualquer pessoa.
 */
export const CAMINHO_LIVROS = 'privado/cigano-livros.json';

let cache: { livros: LivrosCigano | null; em: number } | null = null;
let carregando: Promise<LivrosCigano | null> | null = null;

function baldes(): string[] {
  const nomes = [process.env.FIREBASE_STORAGE_BUCKET, process.env.VITE_FIREBASE_STORAGE_BUCKET];
  try {
    const sa = JSON.parse(Buffer.from(String(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || ''), 'base64').toString('utf-8'));
    if (sa?.project_id) nomes.push(`${sa.project_id}.firebasestorage.app`, `${sa.project_id}.appspot.com`);
  } catch { /* sem conta de serviço */ }
  nomes.push('maria-padilha-rainha-das-7.firebasestorage.app');
  return [...new Set(nomes.filter(Boolean) as string[])];
}

async function baixar(): Promise<LivrosCigano | null> {
  if (getApps().length === 0) return null;
  for (const balde of baldes()) {
    try {
      const [buf] = await getStorage().bucket(balde).file(CAMINHO_LIVROS).download();
      const livros = JSON.parse(buf.toString('utf-8')) as LivrosCigano;
      if (livros?.ifa && livros?.buzios) return livros;
    } catch (err: any) {
      console.warn('[Cigano] livros não encontrados em', balde, String(err?.message || err).slice(0, 120));
    }
  }
  return null;
}

/** Lê o arquivo uma vez e guarda na memória (tenta de novo em 10 min se não achou). */
export async function carregarLivros(): Promise<LivrosCigano | null> {
  const agora = Date.now();
  if (cache && (cache.livros || agora - cache.em < 10 * 60_000)) return cache.livros;
  if (!carregando) {
    carregando = Promise.race([baixar(), new Promise<null>((r) => setTimeout(() => r(null), 15_000))])
      .then((livros) => { cache = { livros, em: Date.now() }; return livros; })
      .finally(() => { carregando = null; });
  }
  return carregando;
}

/** Texto do livro para o odù ou a queda que caiu, pronto para ir junto com os dados da IA ('' se não houver). */
export async function trechoDoLivro(chave: ChaveLivro | undefined): Promise<string> {
  if (!chave) return '';
  const livros = await carregarLivros();
  if (!livros) return '';
  return chave.tipo === 'ifa' ? trechoDoLivroIfa(livros, chave.direita, chave.esquerda, chave.orixas) : trechoDoLivroBuzios(livros, chave.queda, chave.orixas);
}
