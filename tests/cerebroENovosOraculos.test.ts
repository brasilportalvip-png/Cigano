import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ textos: [] as string[], prompts: [] as string[], buscas: [] as any[], livro: 'TRECHO-DO-LIVRO', falhar: false }));
vi.mock('../serverlib/services/geminiService.js', () => ({
  MODEL_CHAIN: ['modelo-teste'],
  getGeminiClient: () => ({
    models: {
      generateContent: async (r: any) => { h.textos.push(r.contents[0].parts[0].text); return { text: 'Leitura completa da pessoa. '.repeat(20) }; },
      generateContentStream: async (r: any) => { h.prompts.push(String(r.config.systemInstruction)); return (async function* () { yield { text: 'Agradeço a confiança.' }; })(); },
    },
  }),
}));
vi.mock('../serverlib/services/bookContextService.js', async (original) => ({
  ...(await original<any>()),
  getBookContext: async (q: any[], _id?: string, status?: any) => { h.buscas.push(q); if (status) status.falhou = h.falhar; if (h.falhar) return ''; return q.length ? `\n1. [Livro | p. 1]: "${h.livro} ${q[0].query}"` : ''; },
}));

import cigano, { semAcentos } from '../api/cigano.js';
import rag from '../api/rag.js';
import { NOVOS_ORACULOS, TODOS_ORACULOS, consultaCompleta } from '../src/cigano/copiaConsulta.js';
import { sanitizarAcoes } from '../src/cigano/persona.js';
import { comOrixasDoLivro, coresDoLivro, forcasDoLivro, lugarDoLivro, perguntasDoOraculo } from '../serverlib/services/livroDoCigano.js';
import { prepararNovo } from '../src/cigano/novosOraculos.js';

const PESSOA = { fullName: 'Maria das Graças Souza', birthDate: '1979-03-21', birthTime: '06:15' };
async function chamar(fn: any, query: any, body?: any, token = 'test_token_admin_cigano') {
  const out: any = { status: 200, data: null, text: '' };
  const res: any = { headersSent: false, status(c: number) { out.status = c; return res; }, json(d: any) { out.data = d; return res; }, setHeader() {}, flushHeaders() {}, write(c: any) { out.text += c; return true; }, end() {} };
  await fn({ method: body ? 'POST' : 'GET', query, body: body || {}, headers: token ? { authorization: `Bearer ${token}` } : {}, socket: { remoteAddress: '127.0.0.1' } }, res);
  return out;
}
beforeEach(() => { h.textos.length = 0; h.prompts.length = 0; h.buscas.length = 0; h.falhar = false; });

describe('Cérebro: só o dono', () => {
  it.each(['catalog', 'search', 'import', 'status', 'reset', 'delete'])('%s recusa visitante e conta comum', async (action) => {
    for (const body of [undefined, {}]) {
      expect((await chamar(rag, { action }, body, '')).status).toBe(401);
      expect((await chamar(rag, { action }, body, 'test_token_visitante1')).status).toBe(403);
    }
  });
});

describe('Todos os oráculos leem pelo livro', () => {
  it.each(TODOS_ORACULOS.map((o) => o.id))('%s joga, busca o livro e entrega o trecho para a leitura', async (id) => {
    const r = await chamar(cigano, { op: 'oraculo' }, { id, dados: PESSOA, outra: { fullName: 'José Pereira', birthDate: '1975-11-02' }, pergunta: 'Vou conseguir um trabalho melhor?' });
    expect(r.status).toBe(200);
    expect(r.data.leitura).toContain('Leitura completa');
    // Cada um mostra na tela a lista do que saiu, o desenho do jogo, ou os dois.
    expect(r.data.oraculo.fatos.length > 0 || !!r.data.oraculo.jogo).toBe(true);
    expect(h.textos[0]).toContain('TRECHO-DO-LIVRO');
    if (NOVOS_ORACULOS.some((o) => o.id === id)) {
      expect(h.textos[0]).toContain('PERGUNTA DA PESSOA: "Vou conseguir um trabalho melhor?"');
    }
  });

  it('a pergunta solta não traz trecho de outro assunto', () => {
    for (const { id } of NOVOS_ORACULOS) {
      const p = prepararNovo(id, PESSOA as any, Date.now(), 'Vou conseguir um trabalho melhor?');
      const q = perguntasDoOraculo(p, PESSOA as any, null, 'Vou conseguir um trabalho melhor?');
      expect(q.length).toBeGreaterThan(0);
      expect(q.filter((x) => /trabalho melhor/.test(x.query) && !x.onlyOdus)).toEqual([]);
    }
  });

  it('a mesa (abertura) e a conversa também leem pelo livro', async () => {
    const c = (await chamar(cigano, { op: 'abrir' }, { dados: PESSOA })).data.consulta;
    await chamar(cigano, { op: 'chat' }, { consultaId: c.id, etapa: { tipo: 'abertura' }, messages: [{ role: 'user', content: 'abre a mesa' }] });
    expect(h.prompts[0]).toContain('TRECHO-DO-LIVRO');
    await chamar(cigano, { op: 'chat' }, { etapa: { tipo: 'conversa' }, messages: [{ role: 'user', content: 'O que o livro ensina sobre Xangô?' }] });
    expect(h.prompts[1]).toContain('TRECHO-DO-LIVRO');
  });
});

it('a cópia leva os oráculos extras depois dos sete', () => {
  const e = (titulo: string): any => ({ status: 'pronto', oraculo: { id: 'x', titulo, fatos: [{ rotulo: 'Saiu', valor: 'algo' }], jogo: null }, leitura: 'Texto lido.' });
  const t = consultaCompleta(PESSOA as any, { tarot: e('Tarô'), anjos: e('Anjos') }, null);
  expect(t).toContain('CONSULTA DOS ORÁCULOS');
  expect(t.indexOf('OS 72 ANJOS')).toBeGreaterThan(t.indexOf('TARÔ DE THOTH'));
});

describe('Nada responde sem o livro', () => {
  it('se o livro não abre, tenta de novo e não escreve leitura nem mensagem final', async () => {
    h.falhar = true;
    const r = await chamar(cigano, { op: 'oraculo' }, { id: 'anjos', dados: PESSOA });
    expect(r.data).toMatchObject({ leitura: null, erro: expect.stringContaining('O livro não abriu') });
    expect(h.buscas).toHaveLength(2);
    expect(h.textos).toHaveLength(0);
    const leituras = ['A', 'B', 'C'].map((titulo) => ({ titulo, leitura: 'x'.repeat(200) }));
    expect((await chamar(cigano, { op: 'mensagem' }, { dados: PESSOA, leituras })).data.leitura).toBeNull();
    const c = await chamar(cigano, { op: 'chat' }, { etapa: { tipo: 'conversa' }, messages: [{ role: 'user', content: 'odu odi' }] });
    expect(h.prompts[0]).toContain('O LIVRO DA CASA NÃO ABRIU AGORA');
    expect(c.text).toContain('"falhou":true');
  });
  it('mostra as páginas usadas e avisa quando o livro não tem o assunto', async () => {
    const r = await chamar(cigano, { op: 'oraculo' }, { id: 'anjos', dados: PESSOA });
    expect(r.data.livro).toEqual({ paginas: ['1'], falhou: false, versao: 3 });
    await chamar(cigano, { op: 'chat' }, { etapa: { tipo: 'conversa' }, messages: [{ role: 'user', content: 'boa tarde' }] });
    expect(h.prompts[0]).toContain('NÃO TROUXE TRECHO');
  });
  it('mensagem final e casal levam o mapa das pessoas pelo livro', async () => {
    const leituras = ['A', 'B', 'C'].map((titulo) => ({ titulo, leitura: 'x'.repeat(200) }));
    await chamar(cigano, { op: 'mensagem' }, { dados: PESSOA, leituras });
    expect(h.textos[0]).toContain('O MAPA DA PESSOA NO LIVRO DA CASA');
    h.buscas.length = 0;
    await chamar(cigano, { op: 'oraculo' }, { id: 'compatibilidade', dados: PESSOA, outra: { fullName: 'José Pereira', birthDate: '1975-11-02' } });
    expect(h.buscas[0].filter((q: any) => q.line)).toHaveLength(2); // o anjo de cada um
  });
  it('a conversa recebe os oráculos da tela', async () => {
    await chamar(cigano, { op: 'chat' }, { etapa: { tipo: 'conversa' }, pessoa: PESSOA, oraculos: [{ titulo: 'Os 72 Anjos', fatos: 'Mensageiro: Yezalel', leitura: 'Veio falar de paz.' }], messages: [{ role: 'user', content: 'fala mais do mensageiro' }] });
    expect(h.prompts[0]).toContain('ORÁCULOS JÁ ABERTOS NA TELA PARA MARIA DAS GRAÇAS SOUZA');
    expect(h.prompts[0]).toContain('Veio falar de paz.');
  });
  it('os orixás da queda na tela e na leitura são os do livro', () => {
    const p = prepararNovo('buzios_completo', PESSOA as any, Date.now(), '');
    const [a, b] = (p.jogo as any).quedas.map((q: any) => q.abertos);
    const n = comOrixasDoLivro(p, `1. "• Abertos: ${a}. Orixás: Orixá Um. • Fala"\n2. "• Abertos: ${b}. Orixás: ${a === b ? 'Orixá Um' : 'Orixá Dois'}. • Fala"`);
    expect(n.fatos[0].detalhe).toContain('Orixá Um');
    expect(n.base).toContain(`Orixás: ${a === b ? 'Orixá Um' : 'Orixá Dois'}`);
  });
});

describe('A tela mostra o que o livro diz', () => {
  it('forças do odù e cores da queda saem do trecho do livro', () => {
    expect(forcasDoLivro('7. [x]: "Folhas: y. Orixás e forças: Elegbara (Èṣù Mowani), Olókun, Olofin."')).toBe('Elegbara (Èṣù Mowani), Olókun, Olofin');
    expect(coresDoLivro('• As suas cores são o preto ou a mistura de qualquer cor. • É')).toBe('o preto ou a mistura de qualquer cor');
    expect(coresDoLivro('• A sua cor é o branco, e às vezes aceita o azul.')).toBe('o branco, e às vezes aceita o azul');
  });
  it('o anjo é o mesmo na Cabala e nos 72 Anjos, com a hora do nascimento', async () => {
    const ana = { fullName: 'Ana Teste', birthDate: '1985-02-24', birthTime: '01:30' };
    const a = await chamar(cigano, { op: 'oraculo' }, { id: 'cabala', dados: ana });
    const b = await chamar(cigano, { op: 'oraculo' }, { id: 'anjos', dados: ana });
    expect(a.data.oraculo.fatos[0].valor).toBe('Habuhiah (nº 68 dos 72)');
    expect(b.data.oraculo.fatos[0].valor).toBe('Habuhiah (nº 68)');
  });
});

describe('Os avisos do livro saem inteiros, com o caminho', () => {
  it('todo oráculo, a mensagem final e a conversa têm a regra, e a antiga saiu', async () => {
    const { promptOraculo, promptMensagemFinal } = await import('../src/cigano/seteOraculos.js');
    const { AVISOS_DO_LIVRO, promptDoCigano } = await import('../src/cigano/persona.js');
    const p = { nowMs: Date.now(), nomeDono: null };
    const textos = [...TODOS_ORACULOS.map((o) => promptOraculo(o.id as any, p)), promptMensagemFinal(p), promptDoCigano({ nowMs: p.nowMs, etapa: { tipo: 'conversa' } })];
    for (const t of textos) {
      expect(t).toContain(AVISOS_DO_LIVRO);
      expect(t).not.toMatch(/não diga que alguém fez trabalho|Não preveja morte|Não assuste/);
    }
    expect(AVISOS_DO_LIVRO).toContain('Aviso não é sentença');
    expect(textos.at(-1)).toContain('CVV 188');
  });
});

describe('Ler de novo o mesmo jogo', () => {
  it.each(['tarot', 'odu', 'buzios'])('%s: a leitura é nova, o jogo é o mesmo', async (id) => {
    const um = await chamar(cigano, { op: 'oraculo' }, { id, dados: PESSOA });
    for (let i = 0; i < 3; i += 1) {
      const outro = await chamar(cigano, { op: 'oraculo' }, { id, dados: PESSOA, jogo: um.data.oraculo.jogo });
      expect(outro.data.oraculo).toEqual(um.data.oraculo);
    }
  });
  it('jogo adulterado é recusado', async () => {
    for (const [id, jogo] of [['buzios', { tipo: 'buzios', conchas: [true] }], ['odu', { tipo: 'opele', jogo: { marcas: [9] } }], ['tarot', { tipo: 'cartas', cartas: [{ id: 'x' }] }], ['anjos', { tipo: 'pecas' }]] as const) {
      expect((await chamar(cigano, { op: 'oraculo' }, { id, dados: PESSOA, jogo })).status).toBe(400);
    }
  });
  it('o lugar do odù é o do livro', () => {
    expect(lugarDoLivro('Família: x. Ocupa o 37º lugar na ordem fixa de Ọ̀rúnmìlà.')).toBe(37);
    expect(lugarDoLivro('nada')).toBe(0);
  });
});

it('leitura sem acentos é reconhecida', () => {
  expect(semAcentos('Voce chega a esta mesa com os bracos cruzados sobre o peito, e a sua vida nao anda. '.repeat(12))).toBe(true);
  expect(semAcentos('Você chega a esta mesa com os braços cruzados sobre o peito, e a sua vida não anda. '.repeat(12))).toBe(false);
  expect(semAcentos('Sim.')).toBe(false);
});
