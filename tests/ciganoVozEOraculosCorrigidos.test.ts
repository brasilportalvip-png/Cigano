import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildNumerologiaSuprema } from '../src/oraculos/numerologia-suprema.js';
import buildCabalaSuprema from '../src/oraculos/cabala-suprema.js';
import { ANJOS_72, anjoDoNascimento, calculateCabala } from '../src/oraculos/cabalaEngine.js';
import { promptDoCigano, sanitizarAcoes } from '../src/cigano/persona.js';
import { detectarIntencao } from '../src/cigano/intents.js';
import { buildFrocSpeechPrompt } from '../serverlib/services/ciganoSpeech.js';

afterEach(() => vi.useRealTimers());

describe('Oráculos — cálculos corrigidos', () => {
  it('numerologia lê a data AAAA-MM-DD do site (ano/mês/dia pessoal, pináculos e desafios)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-08T15:00:00Z'));
    const n: any = buildNumerologiaSuprema({ fullName: 'Maria da Silva Santos', birthDate: '1985-03-27' });
    expect(n.ciclos).toEqual({ anoPessoal: 4, mesPessoal: 6, diaPessoal: 5 });
    expect(n.resumoParaCigano).toContain('Pináculos: 3, 5, 8, 8');
    expect(n.resumoParaCigano).toContain('Desafios: 6, 4, 2, 2');
  });

  it('os 72 anjos cobrem todos os dias do ano, sem buraco e sem repetição', () => {
    const chave = (m: number, d: number) => m * 100 + d;
    for (let m = 1; m <= 12; m += 1) {
      for (let d = 1; d <= new Date(2024, m, 0).getDate(); d += 1) {
        const x = chave(m, d);
        const hits = ANJOS_72.filter((a) => {
          const i = chave(a.start[0], a.start[1]);
          const f = chave(a.end[0], a.end[1]);
          return i <= f ? x >= i && x <= f : x >= i || x <= f;
        });
        expect(hits.length, `${d}/${m}`).toBe(1);
      }
    }
    expect(ANJOS_72).toHaveLength(72);
  });

  it.each([
    [27, 3, 'Jeliel'], [21, 3, 'Vehuiah'], [1, 1, 'Nemamiah'], [29, 2, 'Habuhiah'], [20, 3, 'Mumiah'], [19, 10, 'Mikael'],
  ])('anjo de %i/%i é %s', (dia, mes, anjo) => {
    expect(anjoDoNascimento(dia, mes).name).toBe(anjo);
  });

  it('a cabala da consulta usa o mesmo anjo do mapa natal e não muda com a pergunta', () => {
    expect(calculateCabala('1985-03-27').guardianAngel.name).toBe('Jeliel');
    const a: any = buildCabalaSuprema({ fullName: 'Maria', birthDate: '1985-03-27', question: 'amor' });
    const b: any = buildCabalaSuprema({ fullName: 'Maria', birthDate: '1985-03-27', question: 'dinheiro e trabalho' });
    expect(a.cabala.anjoGuardiao).toBe('Jeliel');
    expect(b.cabala.anjoGuardiao).toBe('Jeliel');
    expect(a.cabala.sephirah.nome).toBe(b.cabala.sephirah.nome);
  });
});

describe('Cigano — voz e jeito da Froc, tarefas por voz', () => {
  it('a voz usa exatamente a direção da Froc.IA', () => {
    const p = buildFrocSpeechPrompt('Olá.');
    expect(p).toContain('natural, calorosa e amigável');
    expect(p).toContain('amigo próximo');
  });

  it('o jeito de conversar é o da Froc', () => {
    const p = promptDoCigano({ nowMs: Date.UTC(2026, 10, 8, 13), etapa: { tipo: 'conversa' } });
    expect(p).toContain('o mesmo jeito da Froc.IA');
    expect(p).toContain('cumprimente com bom dia');
    expect(p).toContain('registrar_dados_natais');
    expect(p).toContain('jogar_buzios');
  });

  it('dados natais ditados viram ação válida; data inválida é descartada', () => {
    const acoes = sanitizarAcoes([
      { name: 'registrar_dados_natais', fullName: 'Maria da Silva', birthDate: '1985-03-27', birthTime: '14:30', birthPlace: null },
      { name: 'registrar_dados_natais', fullName: 'X Y', birthDate: '27/03/1985' },
      { name: 'registrar_outra_pessoa', fullName: 'João Souza', birthDate: '1980-01-02', pergunta: 'ele me ama?' },
    ]);
    expect(acoes).toEqual([
      { name: 'registrar_dados_natais', fullName: 'Maria da Silva', birthDate: '1985-03-27', birthTime: '14:30', birthPlace: null },
      { name: 'registrar_outra_pessoa', fullName: 'João Souza', birthDate: '1980-01-02', birthTime: null, pergunta: 'ele me ama?' },
    ]);
  });

  it('"joga os búzios" funciona por voz, com a pergunta junto', () => {
    const ctx = { temConsulta: false, temAbertura: false, temCruz: false };
    expect(detectarIntencao('joga os búzios pra saber se vou mudar de emprego', ctx)).toEqual({ kind: 'jogar_buzios', pergunta: 'vou mudar de emprego' });
    expect(detectarIntencao('não joga os búzios', ctx)).toBeNull();
  });

  it('a etapa de búzios pede a queda real e proíbe inventar outra', () => {
    const p = promptDoCigano({ nowMs: 0, etapa: { tipo: 'buzios' } });
    expect(p).toContain('A queda:');
    expect(p).toContain('Nunca invente outra queda');
  });
});
