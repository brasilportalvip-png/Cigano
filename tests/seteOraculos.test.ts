import { describe, expect, it } from 'vitest';
import * as ifa from '../src/oraculos/ifa';
import { MEJIS, lancarOpele, oduIfa, todosOsOdus, textoDoMeji, mejiPorMarcas } from '../src/oraculos/ifa';
import { ORACULO_IDS, promptMensagemFinal, oraculoAstrologia, oraculoBuzios, oraculoCabala, oraculoCompatibilidade, oraculoNumerologia, oraculoOdu, oraculoTarot, promptOraculo, CASAS_TAROT } from '../src/cigano/seteOraculos';
import { embaralharBaralho } from '../src/cigano/baralho';

const NOW = Date.parse('2026-12-19T20:00:00Z');
const maria = { fullName: 'Maria Aparecida Souza', birthDate: '1985-07-14', birthTime: null };
const joao = { fullName: 'João Carlos Lima', birthDate: '1982-03-02', birthTime: '08:15' };
const seq = (bits: number[]) => { let i = 0; return () => bits[i++ % bits.length]; };

describe('Ifá: 16 Méjì, opelê e 256 caminhos', () => {
  it('16 Méjì com sinais únicos e texto do dono para todos', () => {
    expect(MEJIS).toHaveLength(16);
    expect(new Set(MEJIS.map((m) => m.marcas.join(''))).size).toBe(16);
    for (const m of MEJIS) expect(textoDoMeji(m)?.significado).toBeTruthy();
  });
  it('256 caminhos, numerados de 1 a 256 sem repetir', () => {
    const t = todosOsOdus();
    expect(t).toHaveLength(256);
    expect(t.map((o) => o.numero)).toEqual(Array.from({ length: 256 }, (_, i) => i + 1));
    expect(t[0].nome).toBe('Ogbè Méjì');
    expect(t[16].nome).toBe('Ogbè Ọ̀yẹ̀kú');
  });
  it('opelê: as 8 metades viram as duas pernas', () => {
    const r = lancarOpele(seq([0, 0, 0, 0, 1, 1, 1, 1])); // I I I I | II II II II
    expect(r.odu.direita.nome).toBe('Ogbè');
    expect(r.odu.esquerda.nome).toBe('Ọ̀yẹ̀kú');
    expect(r.odu.meji).toBe(false);
    expect(mejiPorMarcas([2, 1, 2, 1]).nome).toBe('Òfún');
    expect(oduIfa(MEJIS[2], MEJIS[2]).nome).toBe('Ìwòrì Méjì');
  });
  it('não existe odù pela data de nascimento: o odù só sai jogando', () => {
    expect((ifa as any).oduDeNascimento).toBeUndefined();
  });
});

describe('Os 7 oráculos: dados calculados de verdade, sem inventar', () => {
  it('Tarô: 7 casas, 7 cartas diferentes, com imagem e base para a IA', () => {
    const t = oraculoTarot(maria, embaralharBaralho(), NOW);
    expect(t.fatos).toHaveLength(7);
    expect(t.jogo?.tipo).toBe('cartas');
    const ids = (t.jogo as any).cartas.map((c: any) => c.id);
    expect(new Set(ids).size).toBe(7);
    for (const c of CASAS_TAROT) expect(t.base).toContain(c.casa.toUpperCase());
  });
  it('Astrologia: Sol em Câncer em 14/07/1985, planetas reais e aviso de Lua sem hora', () => {
    const a = oraculoAstrologia(maria, NOW);
    expect(a.fatos.find((f) => f.rotulo === 'Sol')!.valor).toMatch(/^Câncer/);
    expect(a.fatos.map((f) => f.rotulo)).toEqual(expect.arrayContaining(['Lua', 'Mercúrio', 'Vênus', 'Marte', 'Júpiter', 'Saturno']));
    expect(a.base).toMatch(/CÉU DE HOJE/);
    expect(a.base).toMatch(/Ascendente e casas: não calculados/);
  });
  it('Numerologia e Cabala trazem os números e o anjo do período', () => {
    const n = oraculoNumerologia(maria, NOW);
    expect(n.fatos.find((f) => f.rotulo === 'Destino (caminho de vida)')!.valor).toBe('8');
    expect(n.base).toMatch(/Idade atual: 41 anos/);
    const c = oraculoCabala(maria, NOW);
    expect(c.fatos[0].valor).toMatch(/^Melahel \(nº 23 dos 72\)/);
  });
  it('Odù: só o opelê lançado agora, com a chave do livro (direita-esquerda)', () => {
    const o = oraculoOdu(maria, NOW, seq([0, 1, 1, 0, 0, 1, 1, 0])); // Òdí | Òdí → Méjì
    expect(o.fatos[0]).toMatchObject({ rotulo: 'Opelê lançado agora', valor: 'Òdí Méjì' });
    expect(o.fatos.some((f) => /nascimento/i.test(f.rotulo))).toBe(false);
    expect(o.base).not.toMatch(/soma dos dígitos|pela data:/);
    expect(o.jogo).toEqual({ tipo: 'opele', jogo: expect.objectContaining({ nome: 'Òdí Méjì' }) });
    expect(o.livro).toMatchObject({ tipo: 'ifa', direita: 4, esquerda: 4 });
    expect((o.livro as any).orixas.length).toBeGreaterThan(0);
    const og = oraculoOdu(maria, NOW, seq([0, 0, 0, 0, 1, 1, 1, 1])); // direita Ogbè, esquerda Ọ̀yẹ̀kú
    expect(og.fatos[0].valor).toBe('Ogbè Ọ̀yẹ̀kú');
    expect(og.livro).toMatchObject({ tipo: 'ifa', direita: 1, esquerda: 2 });
  });
  it('Búzios: 16 conchas jogadas, a queda é o número de abertos', () => {
    const b = oraculoBuzios(maria, NOW, seq([1, 0])); // 8 abertos
    expect((b.jogo as any).abertos).toBe(8);
    expect((b.jogo as any).conchas).toHaveLength(16);
    expect(b.fatos[1].valor).toMatch(/^EJIÒNILÊ/);
    expect(b.livro).toMatchObject({ tipo: 'buzios', queda: 8 });
  });
  it('Compatibilidade só com a outra pessoa', () => {
    expect(oraculoCompatibilidade(maria, null, NOW)).toBeNull();
    const c = oraculoCompatibilidade(maria, joao, NOW)!;
    expect(c.fatos.find((f) => f.rotulo === 'Vênus')).toBeTruthy();
    expect(c.base).toContain('OUTRA PESSOA: João Carlos Lima');
    expect(c.fatos.some((f) => /Odù/.test(f.rotulo))).toBe(false);
    expect(c.base).not.toMatch(/Odù de nascimento/);
  });
  it('instrução da IA: só os dados, sem inventar, com estrutura própria de cada oráculo', () => {
    for (const id of ORACULO_IDS) {
      const p = promptOraculo(id, { nowMs: NOW, nomeDono: 'Pablo' });
      expect(p).toMatch(/Nunca invente/);
      expect(p).toMatch(/Despertar:/);
      expect(p).toMatch(/Fale DIRETAMENTE com a pessoa/);
      expect(p).toMatch(/Aviso não é sentença/);
    }
    expect(promptOraculo('odu', { nowMs: NOW, nomeDono: null })).toMatch(/O ebó do livro:/);
    expect(promptOraculo('odu', { nowMs: NOW, nomeDono: null })).not.toMatch(/odù de nascimento/i);
    expect(promptOraculo('buzios', { nowMs: NOW, nomeDono: null })).toMatch(/O ebó do livro:/);
    for (const id of ['odu', 'buzios'] as const) expect(promptOraculo(id, { nowMs: NOW, nomeDono: null })).toMatch(/"Saudação:".*exatamente como está/);
  });
});

describe('Cidade, mensagem final e consulta completa', () => {
  it('com hora e cidade a astrologia traz ascendente, meio do céu e casas', () => {
    const a = oraculoAstrologia({ ...maria, birthTime: '15:30', birthPlace: 'São Paulo - SP' }, NOW);
    expect(a.fatos[0].rotulo).toBe('Ascendente');
    expect(a.fatos[1].rotulo).toBe('Meio do Céu');
    expect(a.fatos.find((f) => f.rotulo === 'Sol')!.valor).toMatch(/casa \d+/);
    expect(a.base).toMatch(/Casas \(Placidus, São Paulo - SP\)/);
    const semCidade = oraculoAstrologia({ ...maria, birthTime: '15:30' }, NOW);
    expect(semCidade.base).toMatch(/sem a cidade de nascimento/);
  });
  it('a mensagem final une os oráculos com os blocos pedidos', () => {
    const p = promptMensagemFinal({ nowMs: NOW, nomeDono: null });
    for (const t of ['Antes de você nascer:', 'Sua história até hoje:', 'Onde errou:', 'Onde vai acertar:', 'Com quem pode contar:', 'Sua espiritualidade:', 'Despertar:']) expect(p).toContain(t);
  });
});
