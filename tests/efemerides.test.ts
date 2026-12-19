import { describe, expect, it } from 'vitest';
import { delta, faseDaLua, longitude, mapaAstral, posicao, signoDe } from '../src/oraculos/efemerides';

const U = (s: string) => Date.parse(s);

describe('Efemérides reais (Sol, Lua e planetas)', () => {
  it('Sol: equinócio e solstício de 2000 caem em 0° de Áries e 0° de Capricórnio', () => {
    expect(Math.abs(delta(longitude('Sol', U('2000-03-20T07:35:00Z')), 0))).toBeLessThan(0.05);
    expect(Math.abs(delta(longitude('Sol', U('2000-12-21T13:37:00Z')), 270))).toBeLessThan(0.05);
    expect(Math.abs(delta(longitude('Sol', U('2024-06-20T20:51:00Z')), 90))).toBeLessThan(0.05);
  });

  it('Lua: lua cheia (eclipse de 21/01/2000) e lua nova (06/01/2000) batem com o céu', () => {
    expect(Math.abs(delta(faseDaLua(U('2000-01-21T04:44:00Z')).elongacao, 180))).toBeLessThan(1.5);
    expect(Math.abs(delta(faseDaLua(U('2000-01-06T18:14:00Z')).elongacao, 0))).toBeLessThan(1.5);
    expect(Math.abs(delta(faseDaLua(U('2024-12-15T09:02:00Z')).elongacao, 180))).toBeLessThan(1.5);
    expect(faseDaLua(U('2024-12-15T09:02:00Z')).nome).toBe('Lua Cheia');
  });

  it('planetas trocam de signo nas datas certas', () => {
    const s = (a: any, d: string) => signoDe(longitude(a, U(`${d}T12:00:00Z`))).signo;
    expect(s('Júpiter', '2023-05-10')).toBe('Áries'); expect(s('Júpiter', '2023-05-22')).toBe('Touro');
    expect(s('Saturno', '2023-03-01')).toBe('Aquário'); expect(s('Saturno', '2023-03-12')).toBe('Peixes');
    expect(s('Marte', '2024-07-15')).toBe('Touro'); expect(s('Marte', '2024-07-25')).toBe('Gêmeos');
    expect(s('Vênus', '2024-07-08')).toBe('Câncer'); expect(s('Vênus', '2024-07-14')).toBe('Leão');
    expect(s('Urano', '2022-06-01')).toBe('Touro');
    expect(s('Netuno', '2020-06-01')).toBe('Peixes');
  });

  it('Mercúrio retrógrado em abril de 2024 (01/04 a 25/04)', () => {
    expect(posicao('Mercúrio', U('2024-04-10T12:00:00Z')).retrogrado).toBe(true);
    expect(posicao('Mercúrio', U('2024-05-15T12:00:00Z')).retrogrado).toBe(false);
  });

  it('mapa sem hora avisa os signos possíveis da Lua e não inventa aspectos com a Lua', () => {
    const m = mapaAstral('1990-04-19', null);
    expect(m.horaConhecida).toBe(false);
    expect(m.posicoes.find((p) => p.astro === 'Sol')!.signo).toBe('Áries');
    expect(m.luaPossivel.length).toBeGreaterThanOrEqual(1);
    expect(m.aspectos.every((a) => a.a !== 'Lua' && a.b !== 'Lua')).toBe(true);
    const c = mapaAstral('1990-04-19', '15:30');
    expect(c.luaPossivel).toHaveLength(1);
    expect(Object.values(c.elementos).reduce((x, y) => x + y, 0)).toBe(15);
  });
});
