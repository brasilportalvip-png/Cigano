import { describe, expect, it } from 'vitest';
import { casasPlacidus, casaDe, delta, longitude, mapaAstral } from '../src/oraculos/efemerides';
import { acharCidade, localParaUtc, offsetMinutos, sugerirCidades } from '../src/oraculos/lugar';
import { sanitizarAcoes } from '../src/cigano/persona';

describe('Cidade de nascimento, fuso e horário de verão', () => {
  it('acha a cidade com ou sem acento e com a UF', () => {
    expect(acharCidade('São Paulo - SP')).toMatchObject({ nome: 'São Paulo', uf: 'SP', fuso: 'America/Sao_Paulo' });
    expect(acharCidade('sao paulo/sp')?.nome).toBe('São Paulo');
    expect(acharCidade('Salvador - BA')?.fuso).toBe('America/Bahia');
    expect(acharCidade('Manaus - AM')?.fuso).toBe('America/Manaus');
    expect(acharCidade('Fernando de Noronha - PE')?.fuso).toBe('America/Noronha');
    expect(acharCidade('Cidade Inventada - XX')).toBeNull();
    expect(acharCidade('Bom Jesus')).toBeNull(); // nome repetido sem UF: não adivinha
    expect(sugerirCidades('ribeirao pre')[0]).toBe('Ribeirão Preto - SP');
  });
  it('respeita o horário de verão da época', () => {
    expect(offsetMinutos('America/Sao_Paulo', Date.parse('1990-01-15T12:00:00Z'))).toBe(-120); // verão
    expect(offsetMinutos('America/Sao_Paulo', Date.parse('1990-07-15T12:00:00Z'))).toBe(-180);
    expect(offsetMinutos('America/Sao_Paulo', Date.parse('2019-12-15T12:00:00Z'))).toBe(-180); // acabou em 2019
    expect(offsetMinutos('America/Fortaleza', Date.parse('2010-01-15T12:00:00Z'))).toBe(-180); // Nordeste sem verão em 2010
    expect(offsetMinutos('America/Sao_Paulo', Date.parse('2010-01-15T12:00:00Z'))).toBe(-120);
    expect(localParaUtc('1990-01-15', '10:00', 'America/Sao_Paulo')).toBe(Date.parse('1990-01-15T12:00:00Z'));
    expect(localParaUtc('1990-07-15', '10:00', 'America/Manaus')).toBe(Date.parse('1990-07-15T14:00:00Z'));
  });
});

describe('Ascendente, Meio do Céu e casas (Placidus)', () => {
  const sp = acharCidade('São Paulo - SP')!;
  it('no nascer do sol o Sol está no Ascendente; ao meio-dia solar, no Meio do Céu', () => {
    const nascer = Date.parse('2024-12-21T08:16:00Z'); // 05:16 em São Paulo
    const c1 = casasPlacidus(nascer, sp.lat, sp.lon);
    expect(Math.abs(delta(c1.ascendente, longitude('Sol', nascer)))).toBeLessThan(2.5);
    const meioDia = Date.parse('2024-12-21T15:04:50Z');
    const c2 = casasPlacidus(meioDia, sp.lat, sp.lon);
    expect(Math.abs(delta(c2.meioDoCeu, longitude('Sol', meioDia)))).toBeLessThan(1);
  });
  it('casas em ordem, opostas de 180°, e no Equador as casas dividem o céu igualmente', () => {
    const c = casasPlacidus(Date.parse('1990-04-19T15:30:00Z'), sp.lat, sp.lon);
    for (let i = 0; i < 6; i++) expect(Math.abs(delta(c.cuspides[i + 6], c.cuspides[i] + 180))).toBeLessThan(1e-6);
    for (let i = 0; i < 12; i++) expect(((c.cuspides[(i + 1) % 12] - c.cuspides[i] + 360) % 360)).toBeLessThan(90);
    expect(c.cuspides[9]).toBe(c.meioDoCeu);
    expect(casaDe(c.ascendente + 1, c.cuspides)).toBe(1);
    expect(casaDe(c.meioDoCeu + 1, c.cuspides)).toBe(10);
  });
  it('mapa com hora e cidade traz ascendente e casa de cada astro; sem cidade, não', () => {
    const com = mapaAstral('1990-04-19', '15:30', sp);
    expect(com.casas).not.toBeNull();
    expect(Object.keys(com.casas!.casaDoAstro)).toHaveLength(9);
    expect(mapaAstral('1990-04-19', '15:30', null).casas).toBeNull();
    expect(mapaAstral('1990-04-19', null, sp).casas).toBeNull();
  });
});

describe('Voz: o Cigano conhece as funções novas', () => {
  it('entende copiar, jogar de novo, ler um oráculo, comparar e apagar consulta', () => {
    const a = sanitizarAcoes([
      { name: 'oraculos', comando: 'copiar' },
      { name: 'oraculos', comando: 'ler', oraculo: 'buzios' },
      { name: 'oraculos', comando: 'comparar', outra: { fullName: 'João Lima', birthDate: '1980-01-02' } },
    ]);
    expect(a).toEqual([
      { name: 'oraculos', comando: 'copiar', oraculo: null, outra: null },
      { name: 'oraculos', comando: 'ler', oraculo: 'buzios', outra: null },
      { name: 'oraculos', comando: 'comparar', oraculo: null, outra: { fullName: 'João Lima', birthDate: '1980-01-02', birthTime: null, birthPlace: null } },
    ]);
    expect(sanitizarAcoes([{ name: 'oraculos', comando: 'ler', oraculo: 'inventado' }])).toEqual([]);
    expect(sanitizarAcoes([{ name: 'oraculos', comando: 'apagar_tudo' }])).toEqual([]);
    expect(sanitizarAcoes([{ name: 'apagar_consulta', nome: 'Maria' }])).toEqual([{ name: 'apagar_consulta', nome: 'Maria' }]);
    expect(sanitizarAcoes([{ name: 'registrar_dados_natais', fullName: 'Ana Lima', birthDate: '1990-02-10', birthPlace: 'Recife - PE' }])[0]).toMatchObject({ birthPlace: 'Recife - PE' });
  });
});
