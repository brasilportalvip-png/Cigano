import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { MAX_TRECHO, chaveOrixa, orikisDoJogo, trechoDoLivroBuzios, trechoDoLivroIfa, type LivrosCigano } from '../src/cigano/livros';
import { MEJIS, todosOsOdus } from '../src/oraculos/ifa';

const mini: LivrosCigano = {
  versao: 1,
  fonte: { ifa: 'Dice Ifá', buzios: 'Odú Rosa de Oxalá' },
  ifa: { '1-2': { nome: 'OGBEYEKU', texto: 'Texto de teste.\nEBÓ: ebó de teste.' }, '16-16': { nome: 'OFUN MEJI', texto: 'x'.repeat(MAX_TRECHO + 5000) } },
  buzios: { '8': { nome: 'EJIÒNILÊ', texto: 'Queda de Oxaguiã.' } },
  orikis: {
    meji: { '4': [{ titulo: 'Invocación para la buena fortuna', yoruba: 'linha de teste do Méjì 4', espanhol: 'tradução de teste 4' }] },
    orixa: { OGUN: [{ titulo: 'Alabando al Espíritu del Hierro', yoruba: 'linha de teste de Ogun', espanhol: 'tradução de teste de Ogun' }] },
  },
};

describe('Livros do Cigano: o trecho certo do odù ou da queda', () => {
  it('Ifá: chave perna direita-esquerda, com o nome do livro e o aviso para a IA', () => {
    const t = trechoDoLivroIfa(mini, 1, 2);
    expect(t).toMatch(/^TRECHO DO LIVRO Dice Ifá — odù OGBEYEKU:/);
    expect(t).toMatch(/escreva com as suas palavras/);
    expect(t).toMatch(/cite o ebó como o livro indica/);
    expect(t).toMatch(/dê o aviso como recado do jogo e o caminho/);
    expect(t).toContain('EBÓ: ebó de teste.');
    expect(trechoDoLivroIfa(mini, 2, 1)).toBe('');
  });
  it('oríkìs: do Méjì só quando o odù é Méjì, e do orixá pelo nome com ou sem acento', () => {
    expect(chaveOrixa('Ògún')).toBe('OGUN');
    expect(chaveOrixa('Oxóssi')).toBe('OXOSSI');
    const t = orikisDoJogo(mini, { meji: 4, orixas: ['Ògún', 'Ogun', 'Oxum'] });
    expect(t).toContain('linha de teste do Méjì 4');
    expect(t.match(/linha de teste de Ogun/g)).toHaveLength(1);
    expect(t).toMatch(/Copie em iorubá, exatamente como está/);
    expect(orikisDoJogo(mini, { orixas: ['Oxum'] })).toBe('');
    expect(trechoDoLivroBuzios(mini, 8, ['Ogum'])).toBe(trechoDoLivroBuzios(mini, 8, []));
    expect(trechoDoLivroBuzios(mini, 8, ['Ogun'])).toContain('Oríkì de Ogun');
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
    // oríkìs: os 16 Méjì e os orixás principais; nenhum que o livro reserva para fora das cerimônias públicas
    for (let m = 1; m <= 16; m++) expect(l.orikis!.meji[String(m)]?.[0]?.yoruba, `Méjì ${m}`).toBeTruthy();
    for (const o of ['ESU', 'OGUM', 'OXOSSI', 'OXUM', 'XANGO', 'OXALA', 'YEMANJA', 'OYA', 'NANA', 'IBEJI', 'ORUNMILA', 'OSSAIN']) expect(l.orikis!.orixa[o]?.[0]?.espanhol, o).toBeTruthy();
    expect(l.orikis!.orixa['OMOLU']).toBeUndefined();
    expect(JSON.stringify(l.orikis)).not.toMatch(/No se (puede )?utiliz|Osun personal/);
    expect(l.orikis!.orixa['OXUM'][0].espanhol).toMatch(/Espíritu del Río/);
  });
});
