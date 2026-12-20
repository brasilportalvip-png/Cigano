import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { MAX_TRECHO, trechoDoLivroBuzios, trechoDoLivroIfa, type LivrosCigano } from '../src/cigano/livros';
import { MEJIS, todosOsOdus } from '../src/oraculos/ifa';

const mini: LivrosCigano = {
  versao: 1,
  fonte: { ifa: 'Dice Ifá', buzios: 'Odú Rosa de Oxalá' },
  ifa: { '1-2': { nome: 'OGBEYEKU', texto: 'Fala de separação.\nEBÓ: uma galinha.' }, '16-16': { nome: 'OFUN MEJI', texto: 'x'.repeat(MAX_TRECHO + 5000) } },
  buzios: { '8': { nome: 'EJIÒNILÊ', texto: 'Queda de Oxaguiã.' } },
};

describe('Livros do Cigano: o trecho certo do odù ou da queda', () => {
  it('Ifá: chave perna direita-esquerda, com o nome do livro e o aviso para a IA', () => {
    const t = trechoDoLivroIfa(mini, 1, 2);
    expect(t).toMatch(/^TRECHO DO LIVRO Dice Ifá — odù OGBEYEKU:/);
    expect(t).toMatch(/escreva com as suas palavras/);
    expect(t).toMatch(/cite o ebó como o livro indica/);
    expect(t).toMatch(/nunca anuncie morte/);
    expect(t).toContain('EBÓ: uma galinha.');
    expect(trechoDoLivroIfa(mini, 2, 1)).toBe('');
  });
  it('trecho grande é cortado', () => {
    const t = trechoDoLivroIfa(mini, 16, 16);
    expect(t.length).toBeLessThan(MAX_TRECHO + 1000);
    expect(t).toMatch(/o livro continua\]$/);
  });
  it('Búzios: queda pelo número de abertos', () => {
    expect(trechoDoLivroBuzios(mini, 8)).toMatch(/queda 8, EJIÒNILÊ:/);
    expect(trechoDoLivroBuzios(mini, 0)).toBe('');
  });
  // O arquivo real é privado (Firebase Storage) e não vai para o GitHub; só é conferido onde ele existir.
  const real = process.env.CIGANO_LIVROS || '/tmp/livros/cigano-livros.json';
  it.skipIf(!existsSync(real))('arquivo real: os 256 odùs de Ifá e as 16 quedas, cada um no lugar certo', () => {
    const l = JSON.parse(readFileSync(real, 'utf-8')) as LivrosCigano;
    const raiz = ['OGBE', 'OYEKU', 'IWORI', 'ODI', 'IRO', 'OWONRI', 'OBARA', 'OKANRAN|OKARAN|OKANA', 'OGUNDA', 'OSA', 'IKA', 'OTURUKPON|OTRUKPON', 'OTURA', 'IRETE|IRETU', 'OXE', 'OFUN'];
    const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s/g, '');
    for (const o of todosOsOdus()) {
      const s = l.ifa[`${o.direita.ordem}-${o.esquerda.ordem}`];
      expect(s?.texto.length, o.nome).toBeGreaterThan(1000);
      expect(sem(s.nome), o.nome).toMatch(new RegExp(`^(EJI)?(${raiz[o.direita.ordem - 1]})`));
      if (o.meji) expect(s.nome, o.nome).toMatch(/MEJI|EJIOGBE/);
    }
    expect(Object.keys(l.ifa)).toHaveLength(256);
    expect(MEJIS).toHaveLength(16);
    for (let q = 1; q <= 16; q++) expect(l.buzios[String(q)]?.texto.length, `queda ${q}`).toBeGreaterThan(1000);
    expect(l.buzios['0']).toBeUndefined();
  });
});
