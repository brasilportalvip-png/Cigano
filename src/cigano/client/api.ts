/**
 * Cliente do Cigano: chama /api/cigano com o token do dono e lê a fala em streaming (SSE).
 */
import { auth } from '../../firebase/firebase.js';
import type { CiganoAcao, CiganoEmocao, EtapaCigano } from '../persona.js';
import type { CartaCigano, Tiragem } from '../metodo.js';

export type TokenGetter = () => Promise<string | null>;

export const getToken: TokenGetter = async () => (auth.currentUser ? auth.currentUser.getIdToken() : null);

export class CiganoApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export interface ItemMapa { grupo: string; rotulo: string; valor: string; detalhe?: string; sombra?: string }
export interface DadosNatais { fullName: string; birthDate: string; birthTime?: string | null; birthPlace?: string | null }

export interface ConsultaPublica {
  id: string;
  dados: DadosNatais;
  mapaItens: ItemMapa[];
  tiragens: Tiragem[];
  criadaEm: string;
  atualizadaEm: string;
  perguntasUsadas: number;
  perguntasMax: number;
}

async function chamar<T>(op: string, init: { method?: 'GET' | 'POST'; body?: any; query?: Record<string, string> } = {}): Promise<T> {
  const token = await getToken();
  if (!token) throw new CiganoApiError('Entre com a sua conta de dono.', 401, 'AUTH_REQUIRED');
  const qs = new URLSearchParams({ op, ...(init.query || {}) }).toString();
  const res = await fetch(`/api/cigano?${qs}`, {
    method: init.method || (init.body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new CiganoApiError(data?.error || `Falha (${res.status}).`, res.status, data?.code);
  return data as T;
}

export const cigano = {
  estado: () => chamar<{ dono: boolean; nome: string | null }>('estado'),
  natal: (dados: DadosNatais) => chamar<{ dados: DadosNatais; itens: ItemMapa[] }>('natal', { body: { dados } }),
  abrir: (dados: DadosNatais) => chamar<{ consulta: ConsultaPublica }>('abrir', { body: { dados } }),
  cruz: (consultaId: string) => chamar<{ consulta: ConsultaPublica }>('cruz', { body: { consultaId } }),
  pergunta: (consultaId: string, pergunta: string, outraPessoa?: DadosNatais | null) =>
    chamar<{ consulta: ConsultaPublica; tiragemId: string; indice: number }>('pergunta', { body: { consultaId, pergunta, outraPessoa: outraPessoa || undefined } }),
  consultas: () => chamar<{ consultas: Array<{ id: string; nome: string; nascimento: string; atualizadaEm: string; tiragens: string[]; perguntasUsadas: number }> }>('consultas'),
  consulta: (id: string) => chamar<{ consulta: ConsultaPublica }>('consulta', { query: { id } }),
  cartas: () => chamar<{ cartas: CartaCigano[]; personalizadas: number }>('cartas'),
  salvarCarta: (c: { id: string; luz: string; sombra: string; conselho: string; minhaLeitura: string }) => chamar<{ ok: boolean; carta: CartaCigano }>('cartas', { body: c }),
  /** `jogo`: lê de novo o mesmo jogo que já saiu, sem jogar outra vez. */
  oraculo: (id: string, dados: DadosNatais, outra?: DadosNatais | null, pergunta?: string, jogo?: JogoOraculo | null) =>
    chamar<{ oraculo: OraculoPublico; leitura: string | null; erro?: string; model?: string; livro?: LidoNoLivro }>('oraculo', { body: { id, dados, outra: outra || undefined, pergunta: pergunta || undefined, jogo: jogo || undefined } }),
  apagarConsulta: (id: string) => chamar<{ ok: boolean; nome: string; nascimento: string }>('apagarConsulta', { body: { id } }),
  mensagemFinal: (dados: DadosNatais, leituras: Array<{ titulo: string; leitura: string }>) =>
    chamar<{ leitura: string | null; erro?: string; model?: string }>('mensagem', { body: { dados, leituras } }),
};

/** As páginas do livro que a resposta usou (só para o dono conferir; não vai na cópia). */
export interface LidoNoLivro { paginas: string[]; falhou: boolean; versao?: number }
export interface FatoOraculo { rotulo: string; valor: string; detalhe?: string }
export type JogoOraculo =
  | { tipo: 'cartas'; cartas: Array<{ casa: string; id: string; nome: string; imagem?: string }> }
  | { tipo: 'pecas'; pecas: Array<{ casa: string; simbolo: string; nome: string; vermelho?: boolean }> }
  | { tipo: 'quedas'; quedas: Array<{ rotulo: string; conchas: boolean[]; abertos: number; fechados: number; queda: string }> }
  | { tipo: 'buzios'; conchas: boolean[]; abertos: number; fechados: number; queda: string }
  | { tipo: 'opele'; jogo: { nome: string; marcas: number[]; numero: number; desenho: string[] } };
export interface OraculoPublico { id: string; titulo: string; fatos: FatoOraculo[]; jogo: JogoOraculo | null }

/** Lê um fluxo SSE "event:/data:" (puro, testável). */
export function parseSseChunk(buffer: string): { events: { event: string; data: any }[]; rest: string } {
  const events: { event: string; data: any }[] = [];
  const blocks = buffer.split('\n\n');
  const rest = blocks.pop() ?? '';
  for (const block of blocks) {
    let event = 'message';
    const data: string[] = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).trim());
    }
    if (!data.length) continue;
    try { events.push({ event, data: JSON.parse(data.join('\n')) }); } catch { /* quadro inválido */ }
  }
  return { events, rest };
}

export interface ChatTurn { role: 'user' | 'assistant'; content: string }

export async function ciganoChat(
  payload: {
    messages: ChatTurn[];
    consultaId?: string | null;
    etapa: EtapaCigano;
    dados?: DadosNatais | null;
    casal?: { a: DadosNatais | null; b: DadosNatais; pergunta: string } | null;
    /** Quem está na tela e os oráculos já lidos: a conversa fala da mesma consulta. */
    pessoa?: DadosNatais | null;
    oraculos?: Array<{ titulo: string; fatos: string; leitura: string }>;
  },
  handlers: { onDelta: (t: string) => void; onDone: (r: { text: string; emotion: CiganoEmocao; actions: CiganoAcao[]; livro?: LidoNoLivro }) => void },
  signal?: AbortSignal,
): Promise<void> {
  const token = await getToken();
  if (!token) throw new CiganoApiError('Entre com a sua conta de dono.', 401);
  const res = await fetch('/api/cigano?op=chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok || !res.body) {
    const body: any = await res.json().catch(() => ({}));
    throw new CiganoApiError(body?.error || 'O Cigano não respondeu.', res.status, body?.code);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parsed = parseSseChunk(buffer);
    buffer = parsed.rest;
    for (const ev of parsed.events) {
      if (ev.event === 'delta') handlers.onDelta(String(ev.data?.text || ''));
      else if (ev.event === 'done') { finished = true; handlers.onDone(ev.data); }
      else if (ev.event === 'error') throw new CiganoApiError(ev.data?.error || 'Conexão perdida.', 502);
    }
  }
  if (!finished) throw new CiganoApiError('A resposta do Cigano foi interrompida.', 502);
}
