import { describe, expect, it } from 'vitest';
import { odusDaFala, simples, tituloIoruba } from '../serverlib/services/assuntoDaConversa.js';
import { perguntasDaConversa } from '../serverlib/services/livroDoCigano.js';

const nomes = (t: string, antes = '') => perguntasDaConversa(t, antes).flatMap((q) => q.names || []);

describe('Conversa: o que é chamado pelo nome abre a página certa do livro', () => {
  it.each(['odu odi', 'Odi', 'fale do odu odi', 'Òdí Méjì', '[MESA] odu odi'])('"%s" procura Òdí', (t) => {
    expect(nomes(t)).toContain('Òdí Méjì');
  });
  it('dois nomes seguidos são um só caminho; nomes em português também valem', () => {
    expect(odusDaFala(simples('Ogbe Òdí'))).toEqual([{ direita: 0, esquerda: 3 }]);
    expect(odusDaFala('odu obeogunda')).toEqual([{ direita: 13, esquerda: 13 }]);
    expect(odusDaFala('odi e obara')).toHaveLength(2);
    expect(odusDaFala('oxe o que e isso')).toEqual([]);
    expect(odusDaFala('odu oxe')).toHaveLength(1);
  });
  it('a pergunta seguinte continua no mesmo assunto', () => {
    expect(nomes('e no amor?', 'odu odi')).toContain('Òdí Méjì');
    expect(nomes('e no amor?', 'boa tarde')).toEqual([]);
  });
  it('cartas, anjos, espíritos e letras', () => {
    expect(nomes('carta a morte')).toContain('A Morte');
    expect(nomes('três de copas')).toContain('Três de Copas');
    expect(nomes('anjo Jeliel')).toContain('Jeliel');
    expect(nomes('daimon Paimon')).toContain('Paimon');
    expect(nomes('letra aleph')).toContain('Aleph');
    expect(nomes('o sol está forte hoje na praia')).toEqual([]);
  });
  it('orixá pelo nome abre a seção dele; um pedido de ebó continua busca livre', () => {
    for (const t of ['ogum', 'quem é Oxum?', 'me fale sobre Xangô']) expect(perguntasDaConversa(t)[0].wholeSection).toBeTruthy();
    expect(perguntasDaConversa('ebó para ogum')[0].wholeSection).toBeUndefined();
    expect(perguntasDaConversa('ebó para Oxóssi')[0].query).toContain('osoosi');
    expect(perguntasDaConversa('qualidades de Oxum')[0].wholeSection!.start.test('As qualidades de Ọ̀ṣun')).toBe(true);
    expect(perguntasDaConversa('quais são os filhos de ogum')[0].wholeSection).toBeTruthy();
    for (const titulo of ['Ọ̀ṣun', 'Ọ̀ṣun'.normalize('NFD'), 'Ọ̀ṣun'.normalize('NFC')]) expect(tituloIoruba('osun').test(titulo)).toBe(true);
    expect(tituloIoruba('oba').test('Ọbàtálá')).toBe(false);
  });
  it.each(['boa tarde', 'abre a mesa', 'sim', 'pode começar'])('"%s" não gasta busca', (t) => {
    expect(perguntasDaConversa(t)).toEqual([]);
  });
});

describe('A conversa enxerga a consulta aberta', () => {
  const mesa = { dados: { fullName: 'Maria Souza', birthDate: '1985-03-27', birthTime: '14:30' } as any, fatos: 'Odù de Ifá: Odù que saiu: Ogbè Òdí; Odù: Ogbè Òdí\nTarô: O Sol' };
  it('"o anjo dela" abre o anjo da pessoa; "o odù que saiu" abre o odù da tela', () => {
    expect(perguntasDaConversa('o que diz o anjo dela?', '', mesa).flatMap((q) => q.names || [])).toContain('Jeliel');
    expect(perguntasDaConversa('explica o odu que saiu', '', mesa).flatMap((q) => q.names || [])).toContain('Ogbè Òdí');
  });
});
