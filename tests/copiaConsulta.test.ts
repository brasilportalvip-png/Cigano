import { describe, expect, it } from 'vitest';
import { consultaCompleta } from '../src/cigano/copiaConsulta';

describe('Copiar consulta completa (para mandar à pessoa)', () => {
  it('ficha no começo, os oráculos na ordem com os dados e a leitura, e a mensagem final no fim', () => {
    const estados: any = {
      tarot: { status: 'pronto', oraculo: { id: 'tarot', titulo: 'Tarô', fatos: [], jogo: { tipo: 'cartas', cartas: [{ casa: 'Quem é agora', id: 'x', nome: 'O Louco' }] } }, leitura: 'Quem é agora: você começa de novo.' },
      astrologia: { status: 'pronto', oraculo: { id: 'astrologia', titulo: 'Astrologia', fatos: [{ rotulo: 'Sol', valor: 'Câncer 22°' }], jogo: null }, leitura: 'Essência: coração quente.' },
      numerologia: { status: 'carregando' },
    };
    const t = consultaCompleta({ fullName: 'Maria Souza', birthDate: '1985-07-14', birthTime: '15:30', birthPlace: 'São Paulo - SP' }, estados, 'Despertar: comece hoje.', new Date('2026-12-20T12:00:00Z'));
    expect(t.startsWith('✦ MAGIA DO TAROT — CONSULTA DOS 7 ORÁCULOS ✦')).toBe(true);
    expect(t).toContain('Para: Maria Souza');
    expect(t).toContain('Nascimento: 14/07/1985 às 15:30 em São Paulo - SP');
    expect(t).toContain('1. TARÔ DE THOTH\n\n1. Quem é agora: O Louco\n\nQuem é agora: você começa de novo.');
    expect(t).toContain('2. ASTROLOGIA\n\n• Sol: Câncer 22°\n\nEssência: coração quente.');
    expect(t).not.toContain('NUMEROLOGIA'); // ainda lendo: não entra
    expect(t.indexOf('MENSAGEM FINAL DO CIGANO')).toBeGreaterThan(t.indexOf('ASTROLOGIA'));
    expect(t).toContain('Despertar: comece hoje.');
  });
});
