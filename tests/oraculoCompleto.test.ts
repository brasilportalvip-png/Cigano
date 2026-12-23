import { describe, expect, it, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({ fala: [] as any[], leitura: [] as any[], pedidos: [] as any[] }));
vi.mock('../serverlib/services/geminiService.js', () => ({
  MODEL_CHAIN: ['a', 'b', 'c'],
  getGeminiClient: () => ({ models: {
    generateContent: async (r: any) => { h.pedidos.push(r); return h.leitura.shift(); },
    generateContentStream: async (r: any) => { h.pedidos.push(r); const partes = h.fala.shift(); return (async function* () { for (const p of partes) yield p; })(); },
  } }),
}));
const { default: cigano, cortado } = await import('../api/cigano.js');

const chamar = async (op: string, body: any) => {
  let json: any; let texto = '';
  const res: any = { status() { return res; }, json(x: any) { json = x; return res; }, setHeader() {}, writeHead() {}, flushHeaders() {}, write(s: string) { texto += s; return true; }, end() {} };
  await cigano({ method: 'POST', query: { op }, body, headers: { authorization: 'Bearer test_token_admin1' }, socket: {} } as any, res);
  return { json, texto };
};
const fim = (text: string, finishReason: string) => ({ text, candidates: [{ finishReason }] });

describe('Nenhum oráculo sai incompleto', () => {
  beforeEach(() => { h.fala = []; h.leitura = []; h.pedidos = []; });
  it('reconhece o corte', () => {
    expect([cortado('MAX_TOKENS'), cortado('STOP'), cortado(undefined)]).toEqual([true, false, false]);
  });
  it('leitura cortada não é entregue; vale a inteira do próximo modelo', async () => {
    h.leitura = [fim('É metade só, não terminou. '.repeat(20), 'MAX_TOKENS'), fim('Você está inteira, é só coração. '.repeat(20), 'STOP')];
    const { json } = await chamar('oraculo', { id: 'moedas', dados: { fullName: 'Ana Lucia Laurindo', birthDate: '1985-02-24' } });
    expect(json.leitura).toContain('inteira');
    expect(json.leitura).not.toContain('metade');
  });
  it('conversa cortada continua do ponto onde parou', async () => {
    h.fala = [[fim('Boa noite. O livro ensina que Xangô é justiça e', 'MAX_TOKENS')], [fim(' também é fogo.', 'STOP')]];
    const { texto } = await chamar('chat', { etapa: { tipo: 'conversa' }, messages: [{ role: 'user', content: 'boa noite' }] });
    expect(h.pedidos).toHaveLength(2);
    expect(h.pedidos[1].contents.at(-2)).toMatchObject({ role: 'model' });
    expect(texto).toContain('é justiça e também é fogo.');
  });
});
