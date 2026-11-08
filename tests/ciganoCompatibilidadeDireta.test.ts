import { describe, expect, it } from 'vitest';
import { promptDoCigano, sanitizarAcoes } from '../src/cigano/persona.js';
import { compararDadosNatais } from '../src/cigano/natal.js';

describe('Compatibilidade amorosa direta (sem abrir a mesa)', () => {
  it('entende o casal ditado por voz e aceita só a outra pessoa', () => {
    const [completo, soOutra, invalido] = [
      sanitizarAcoes([{ name: 'comparar_casal', pessoa1: { fullName: 'Maria da Silva', birthDate: '1985-03-27', birthTime: '14:30' }, pessoa2: { fullName: 'João Souza', birthDate: '1980-01-02' }, pergunta: 'eles combinam?' }]),
      sanitizarAcoes([{ name: 'comparar_casal', pessoa1: null, pessoa2: { fullName: 'João Souza', birthDate: '1980-01-02' } }]),
      sanitizarAcoes([{ name: 'comparar_casal', pessoa2: { fullName: 'João', birthDate: '02/01/1980' } }]),
    ];
    expect(completo).toEqual([{ name: 'comparar_casal', pessoa1: { fullName: 'Maria da Silva', birthDate: '1985-03-27', birthTime: '14:30' }, pessoa2: { fullName: 'João Souza', birthDate: '1980-01-02', birthTime: null }, pergunta: 'eles combinam?' }]);
    expect(soOutra[0]).toMatchObject({ name: 'comparar_casal', pessoa1: null, pergunta: 'Como é a compatibilidade desse casal?' });
    expect(invalido).toEqual([]);
  });

  it('o Cigano sabe pedir a compatibilidade e tem o roteiro da resposta', () => {
    expect(promptDoCigano({ nowMs: 0, etapa: { tipo: 'conversa' } })).toContain('comparar_casal');
    const p = promptDoCigano({ nowMs: 0, etapa: { tipo: 'compatibilidade' } });
    expect(p).toMatch(/Resumo do casal:[\s\S]+Onde combinam:[\s\S]+Onde travam:[\s\S]+Conselho:/);
  });

  it('a comparação dos dois mapas é calculada de verdade', () => {
    const texto = compararDadosNatais(
      { fullName: 'Maria da Silva', birthDate: '1985-03-27', birthTime: '14:30' },
      { fullName: 'João Souza', birthDate: '1980-01-02', birthTime: null },
      'eles combinam?'
    );
    expect(texto).toContain('Maria da Silva x João Souza');
    expect(texto).toContain('MAPA DA OUTRA PESSOA');
    expect(texto).not.toContain('sinastria indisponível');
  });
});
