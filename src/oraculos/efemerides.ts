/**
 * Efemérides: posição real do Sol, da Lua e dos planetas (zodíaco tropical) numa data e hora.
 * Algoritmo de Paul Schlyter ("How to compute planetary positions"), com as perturbações
 * principais da Lua, de Júpiter, Saturno e Urano. Precisão de cerca de 1–2 minutos de arco para o
 * Sol e os planetas e poucos minutos para a Lua: o signo sai certo, salvo a poucos minutos da troca.
 */
export const SIGNOS = ['Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem', 'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'] as const;
export type Signo = (typeof SIGNOS)[number];
export const ELEMENTO_DO_SIGNO: Record<Signo, 'Fogo' | 'Terra' | 'Ar' | 'Água'> = {
  Áries: 'Fogo', Touro: 'Terra', Gêmeos: 'Ar', Câncer: 'Água', Leão: 'Fogo', Virgem: 'Terra',
  Libra: 'Ar', Escorpião: 'Água', Sagitário: 'Fogo', Capricórnio: 'Terra', Aquário: 'Ar', Peixes: 'Água',
};
export const MODALIDADE_DO_SIGNO: Record<Signo, 'Cardinal' | 'Fixo' | 'Mutável'> = {
  Áries: 'Cardinal', Touro: 'Fixo', Gêmeos: 'Mutável', Câncer: 'Cardinal', Leão: 'Fixo', Virgem: 'Mutável',
  Libra: 'Cardinal', Escorpião: 'Fixo', Sagitário: 'Mutável', Capricórnio: 'Cardinal', Aquário: 'Fixo', Peixes: 'Mutável',
};

export type Astro = 'Sol' | 'Lua' | 'Mercúrio' | 'Vênus' | 'Marte' | 'Júpiter' | 'Saturno' | 'Urano' | 'Netuno';
export const ASTROS: Astro[] = ['Sol', 'Lua', 'Mercúrio', 'Vênus', 'Marte', 'Júpiter', 'Saturno', 'Urano', 'Netuno'];

import { localParaUtc, type Lugar } from './lugar.js';

const RAD = Math.PI / 180;
const rev = (x: number) => ((x % 360) + 360) % 360;
const sind = (x: number) => Math.sin(x * RAD);
const cosd = (x: number) => Math.cos(x * RAD);
const atan2d = (y: number, x: number) => Math.atan2(y, x) / RAD;

/** Dias desde 2000-01-00 0h UT (o "d" de Schlyter). */
export function diaSchlyter(utcMs: number): number {
  return utcMs / 86_400_000 - Date.UTC(1999, 11, 31) / 86_400_000;
}

interface Elementos { N: number; i: number; w: number; a: number; e: number; M: number }

function elementos(astro: Exclude<Astro, 'Lua'> | 'Lua', d: number): Elementos {
  switch (astro) {
    case 'Sol': return { N: 0, i: 0, w: 282.9404 + 4.70935e-5 * d, a: 1, e: 0.016709 - 1.151e-9 * d, M: 356.047 + 0.9856002585 * d };
    case 'Lua': return { N: 125.1228 - 0.0529538083 * d, i: 5.1454, w: 318.0634 + 0.1643573223 * d, a: 60.2666, e: 0.0549, M: 115.3654 + 13.0649929509 * d };
    case 'Mercúrio': return { N: 48.3313 + 3.24587e-5 * d, i: 7.0047 + 5.0e-8 * d, w: 29.1241 + 1.01444e-5 * d, a: 0.387098, e: 0.205635 + 5.59e-10 * d, M: 168.6562 + 4.0923344368 * d };
    case 'Vênus': return { N: 76.6799 + 2.4659e-5 * d, i: 3.3946 + 2.75e-8 * d, w: 54.891 + 1.38374e-5 * d, a: 0.72333, e: 0.006773 - 1.302e-9 * d, M: 48.0052 + 1.6021302244 * d };
    case 'Marte': return { N: 49.5574 + 2.11081e-5 * d, i: 1.8497 - 1.78e-8 * d, w: 286.5016 + 2.92961e-5 * d, a: 1.523688, e: 0.093405 + 2.516e-9 * d, M: 18.6021 + 0.5240207766 * d };
    case 'Júpiter': return { N: 100.4542 + 2.76854e-5 * d, i: 1.303 - 1.557e-7 * d, w: 273.8777 + 1.64505e-5 * d, a: 5.20256, e: 0.048498 + 4.469e-9 * d, M: 19.895 + 0.0830853001 * d };
    case 'Saturno': return { N: 113.6634 + 2.3898e-5 * d, i: 2.4886 - 1.081e-7 * d, w: 339.3939 + 2.97661e-5 * d, a: 9.55475, e: 0.055546 - 9.499e-9 * d, M: 316.967 + 0.0334442282 * d };
    case 'Urano': return { N: 74.0005 + 1.3978e-5 * d, i: 0.7733 + 1.9e-8 * d, w: 96.6612 + 3.0565e-5 * d, a: 19.18171 - 1.55e-8 * d, e: 0.047318 + 7.45e-9 * d, M: 142.5905 + 0.011725806 * d };
    case 'Netuno': return { N: 131.7806 + 3.0173e-5 * d, i: 1.77 - 2.55e-7 * d, w: 272.8461 - 6.027e-6 * d, a: 30.05826 + 3.313e-8 * d, e: 0.008606 + 2.15e-9 * d, M: 260.2471 + 0.005995147 * d };
  }
}

/** Resolve a equação de Kepler e devolve distância e anomalia verdadeira. */
function orbita(el: Elementos): { r: number; v: number } {
  const M = rev(el.M);
  let E = M + (el.e / RAD) * sind(M) * (1 + el.e * cosd(M));
  for (let k = 0; k < 30; k++) {
    const E1 = E - (E - (el.e / RAD) * sind(E) - M) / (1 - el.e * cosd(E));
    if (Math.abs(E1 - E) < 1e-7) { E = E1; break; }
    E = E1;
  }
  const xv = el.a * (cosd(E) - el.e);
  const yv = el.a * Math.sqrt(1 - el.e * el.e) * sind(E);
  return { r: Math.sqrt(xv * xv + yv * yv), v: atan2d(yv, xv) };
}

function eclipticaHelio(el: Elementos): { lon: number; lat: number; r: number } {
  const { r, v } = orbita(el);
  const vw = v + el.w;
  const xh = r * (cosd(el.N) * cosd(vw) - sind(el.N) * sind(vw) * cosd(el.i));
  const yh = r * (sind(el.N) * cosd(vw) + cosd(el.N) * sind(vw) * cosd(el.i));
  const zh = r * sind(vw) * sind(el.i);
  return { lon: rev(atan2d(yh, xh)), lat: atan2d(zh, Math.sqrt(xh * xh + yh * yh)), r };
}

/** Longitude eclíptica geocêntrica (graus, 0 = 0° de Áries) de um astro no instante dado. */
export function longitude(astro: Astro, utcMs: number): number {
  const d = diaSchlyter(utcMs);
  const sol = elementos('Sol', d);
  const so = orbita(sol);
  const lonSol = rev(so.v + sol.w);
  if (astro === 'Sol') return lonSol;

  if (astro === 'Lua') {
    const lu = elementos('Lua', d);
    const h = eclipticaHelio(lu);
    const Ms = rev(sol.M), Mm = rev(lu.M), Nm = rev(lu.N);
    const Ls = rev(Ms + sol.w), Lm = rev(Mm + lu.w + Nm);
    const D = rev(Lm - Ls), F = rev(Lm - Nm);
    const lon = h.lon
      - 1.274 * sind(Mm - 2 * D) + 0.658 * sind(2 * D) - 0.186 * sind(Ms)
      - 0.059 * sind(2 * Mm - 2 * D) - 0.057 * sind(Mm - 2 * D + Ms) + 0.053 * sind(Mm + 2 * D)
      + 0.046 * sind(2 * D - Ms) + 0.041 * sind(Mm - Ms) - 0.035 * sind(D) - 0.031 * sind(Mm + Ms)
      - 0.015 * sind(2 * F - 2 * D) + 0.011 * sind(Mm - 4 * D);
    return rev(lon);
  }

  const el = elementos(astro, d);
  const h = eclipticaHelio(el);
  let { lon } = h;
  const Mj = rev(elementos('Júpiter', d).M), Ms = rev(elementos('Saturno', d).M), Mu = rev(elementos('Urano', d).M);
  if (astro === 'Júpiter') {
    lon += -0.332 * sind(2 * Mj - 5 * Ms - 67.6) - 0.056 * sind(2 * Mj - 2 * Ms + 21) + 0.042 * sind(3 * Mj - 5 * Ms + 21)
      - 0.036 * sind(Mj - 2 * Ms) + 0.022 * cosd(Mj - Ms) + 0.023 * sind(2 * Mj - 3 * Ms + 52) - 0.016 * sind(Mj - 5 * Ms - 69);
  } else if (astro === 'Saturno') {
    lon += 0.812 * sind(2 * Mj - 5 * Ms - 67.6) - 0.229 * cosd(2 * Mj - 4 * Ms - 2) + 0.119 * sind(Mj - 2 * Ms - 3)
      + 0.046 * sind(2 * Mj - 6 * Ms - 69) + 0.014 * sind(Mj - 3 * Ms + 32);
  } else if (astro === 'Urano') {
    lon += 0.04 * sind(Ms - 2 * Mu + 6) + 0.035 * sind(Ms - 3 * Mu + 33) - 0.015 * sind(Mj - Mu + 20);
  }
  // Heliocêntrico → geocêntrico (soma a posição da Terra, oposta à do Sol)
  const xh = h.r * cosd(lon) * cosd(h.lat), yh = h.r * sind(lon) * cosd(h.lat);
  const xs = so.r * cosd(lonSol), ys = so.r * sind(lonSol);
  return rev(atan2d(yh + ys, xh + xs));
}

export interface PosicaoAstro {
  astro: Astro;
  longitude: number;
  signo: Signo;
  grau: number; // 0–29 dentro do signo
  minuto: number;
  retrogrado: boolean;
}

export function signoDe(lon: number): { signo: Signo; grau: number; minuto: number } {
  const l = rev(lon);
  const idx = Math.floor(l / 30) % 12;
  const dentro = l - idx * 30;
  const grau = Math.floor(dentro);
  return { signo: SIGNOS[idx], grau, minuto: Math.floor((dentro - grau) * 60) };
}

/** Diferença angular com sinal (−180..180). */
export function delta(a: number, b: number): number {
  return ((a - b + 540) % 360) - 180;
}

export function posicao(astro: Astro, utcMs: number): PosicaoAstro {
  const lon = longitude(astro, utcMs);
  const antes = longitude(astro, utcMs - 43_200_000);
  const depois = longitude(astro, utcMs + 43_200_000);
  const retrogrado = astro !== 'Sol' && astro !== 'Lua' && delta(depois, antes) < 0;
  return { astro, longitude: lon, ...signoDe(lon), retrogrado };
}

export const FASES_LUA = [
  { ate: 22.5, nome: 'Lua Nova', sentido: 'começo, semente, intenção guardada; a pessoa inicia sem mostrar tudo.' },
  { ate: 67.5, nome: 'Lua Crescente (início)', sentido: 'impulso para crescer, vontade de afirmar-se e de vencer a inércia.' },
  { ate: 112.5, nome: 'Quarto Crescente', sentido: 'ação e crise que fortalece; a pessoa decide e enfrenta.' },
  { ate: 157.5, nome: 'Crescente Gibosa', sentido: 'aperfeiçoamento, análise e busca de sentido antes da colheita.' },
  { ate: 202.5, nome: 'Lua Cheia', sentido: 'plenitude, emoção à flor da pele, relações e consciência do outro.' },
  { ate: 247.5, nome: 'Minguante Gibosa (disseminadora)', sentido: 'partilha do que aprendeu, ensina e espalha a experiência.' },
  { ate: 292.5, nome: 'Quarto Minguante', sentido: 'revisão, rompimento com o que não serve e mudança de crenças.' },
  { ate: 337.5, nome: 'Lua Balsâmica', sentido: 'encerramento de ciclo, intuição forte, sensibilidade espiritual e desapego.' },
  { ate: 360.1, nome: 'Lua Nova', sentido: 'começo, semente, intenção guardada; a pessoa inicia sem mostrar tudo.' },
];

export function faseDaLua(utcMs: number): { elongacao: number; nome: string; sentido: string; iluminacao: number } {
  const el = rev(longitude('Lua', utcMs) - longitude('Sol', utcMs));
  const f = FASES_LUA.find((x) => el < x.ate)!;
  return { elongacao: el, nome: f.nome, sentido: f.sentido, iluminacao: Math.round(((1 - cosd(el)) / 2) * 100) };
}

/**
 * Instante do nascimento em UTC, pela hora do relógio no lugar do nascimento, com o horário de
 * verão daquele dia. Sem cidade, usa o fuso de Brasília (com o horário de verão da época).
 * Sem hora, usa meio-dia (e o mapa avisa o que pode mudar com a hora).
 */
export function instanteNascimento(birthDate: string, birthTime?: string | null, lugar?: Lugar | null): { utcMs: number; horaConhecida: boolean } {
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(birthTime || ''));
  return { utcMs: localParaUtc(birthDate, t ? `${t[1]}:${t[2]}` : '12:00', lugar?.fuso || 'America/Sao_Paulo'), horaConhecida: !!t };
}

// ------------------------------------------------------------------------ Ascendente, Meio do Céu e casas
/** Obliquidade da eclíptica (graus). */
export function obliquidade(utcMs: number): number {
  return 23.4393 - 3.563e-7 * diaSchlyter(utcMs);
}

/** Tempo sideral local em graus (ARMC). */
export function armc(utcMs: number, lonLeste: number): number {
  const jd = utcMs / 86_400_000 + 2440587.5;
  const T = (jd - 2451545) / 36525;
  const gmst = 280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T - (T * T * T) / 38710000;
  return rev(gmst + lonLeste);
}

/** Longitude eclíptica do ponto do equador com ascensão reta "ra" (graus). */
function lonDaAR(ra: number, eps: number): number {
  return rev(atan2d(sind(ra), cosd(ra) * cosd(eps)));
}

export interface Casas {
  ascendente: number;
  meioDoCeu: number;
  /** Cúspides 1–12 (Placidus), índice 0 = casa 1. */
  cuspides: number[];
}

/** Ascendente, Meio do Céu e as 12 casas de Placidus para o instante e o lugar. */
export function casasPlacidus(utcMs: number, lat: number, lonLeste: number): Casas {
  const eps = obliquidade(utcMs);
  const ramc = armc(utcMs, lonLeste);
  const mc = lonDaAR(ramc, eps);
  const asc = rev(atan2d(cosd(ramc), -(sind(ramc) * cosd(eps) + Math.tan(lat * RAD) * sind(eps))));
  const cuspide = (fracao: number, acima: boolean): number => {
    // Placidus: divide o semi-arco (diurno acima do horizonte, noturno abaixo) em terços
    let lon = rev(acima ? mc + 90 * fracao : mc + 180 - 90 * fracao);
    for (let k = 0; k < 50; k++) {
      const dec = Math.asin(sind(eps) * sind(lon)) / RAD;
      const x = Math.tan(lat * RAD) * Math.tan(dec * RAD);
      const ad = Math.asin(Math.max(-1, Math.min(1, x))) / RAD;
      const ra = acima ? ramc + fracao * (90 + ad) : ramc + 180 - fracao * (90 - ad);
      const novo = lonDaAR(ra, eps);
      if (Math.abs(delta(novo, lon)) < 1e-6) { lon = novo; break; }
      lon = novo;
    }
    return lon;
  };
  const c11 = cuspide(1 / 3, true), c12 = cuspide(2 / 3, true);
  const c3 = cuspide(1 / 3, false), c2 = cuspide(2 / 3, false);
  const cuspides = [asc, c2, c3, rev(mc + 180), rev(c11 + 180), rev(c12 + 180), rev(asc + 180), rev(c2 + 180), rev(c3 + 180), mc, c11, c12];
  return { ascendente: asc, meioDoCeu: mc, cuspides };
}

/** Em que casa (1–12) cai uma longitude. */
export function casaDe(lon: number, cuspides: number[]): number {
  for (let i = 0; i < 12; i++) {
    const ini = cuspides[i], fim = cuspides[(i + 1) % 12];
    const tam = rev(fim - ini), pos = rev(lon - ini);
    if (pos < tam) return i + 1;
  }
  return 1;
}

export interface MapaAstral {
  posicoes: PosicaoAstro[];
  /** Com hora e cidade: ascendente, meio do céu, casas e a casa de cada astro. */
  casas: (Casas & { casaDoAstro: Partial<Record<Astro, number>> }) | null;
  lugar: Lugar | null;
  fase: ReturnType<typeof faseDaLua>;
  horaConhecida: boolean;
  /** Sem hora: a Lua pode estar em outro signo dependendo da hora do nascimento. */
  luaPossivel: Signo[];
  elementos: Record<'Fogo' | 'Terra' | 'Ar' | 'Água', number>;
  modalidades: Record<'Cardinal' | 'Fixo' | 'Mutável', number>;
  elementoDominante: 'Fogo' | 'Terra' | 'Ar' | 'Água';
  elementoFraco: 'Fogo' | 'Terra' | 'Ar' | 'Água';
  aspectos: Array<{ a: Astro; b: Astro; tipo: string; orbe: number }>;
}

const ASPECTOS = [
  { tipo: 'conjunção', angulo: 0, orbe: 8 },
  { tipo: 'oposição', angulo: 180, orbe: 8 },
  { tipo: 'trígono', angulo: 120, orbe: 7 },
  { tipo: 'quadratura', angulo: 90, orbe: 7 },
  { tipo: 'sextil', angulo: 60, orbe: 5 },
];

export function mapaAstral(birthDate: string, birthTime?: string | null, lugar?: Lugar | null): MapaAstral {
  const { utcMs, horaConhecida } = instanteNascimento(birthDate, birthTime, lugar);
  const posicoes = ASTROS.map((a) => posicao(a, utcMs));
  const fuso = lugar?.fuso || 'America/Sao_Paulo';
  const inicioDia = localParaUtc(birthDate, '00:00', fuso), fimDia = localParaUtc(birthDate, '23:59', fuso);
  let casas: MapaAstral['casas'] = null;
  if (horaConhecida && lugar) {
    const c = casasPlacidus(utcMs, lugar.lat, lugar.lon);
    casas = { ...c, casaDoAstro: Object.fromEntries(posicoes.map((p) => [p.astro, casaDe(p.longitude, c.cuspides)])) };
  }
  const luaPossivel = horaConhecida ? [posicoes[1].signo]
    : [...new Set([signoDe(longitude('Lua', inicioDia)).signo, posicoes[1].signo, signoDe(longitude('Lua', fimDia)).signo])];
  const peso: Partial<Record<Astro, number>> = { Sol: 3, Lua: 3, Mercúrio: 2, Vênus: 2, Marte: 2, Júpiter: 1, Saturno: 1, Urano: 0.5, Netuno: 0.5 };
  const elementos = { Fogo: 0, Terra: 0, Ar: 0, Água: 0 };
  const modalidades = { Cardinal: 0, Fixo: 0, Mutável: 0 };
  for (const p of posicoes) {
    elementos[ELEMENTO_DO_SIGNO[p.signo]] += peso[p.astro] || 0;
    modalidades[MODALIDADE_DO_SIGNO[p.signo]] += peso[p.astro] || 0;
  }
  const ordem = (Object.keys(elementos) as Array<keyof typeof elementos>).sort((a, b) => elementos[b] - elementos[a]);
  const aspectos: MapaAstral['aspectos'] = [];
  const pessoais: Astro[] = ['Sol', 'Lua', 'Mercúrio', 'Vênus', 'Marte', 'Júpiter', 'Saturno'];
  for (let i = 0; i < pessoais.length; i++) {
    for (let j = i + 1; j < posicoes.length; j++) {
      const A = posicoes.find((p) => p.astro === pessoais[i])!, B = posicoes[j];
      if (A.astro === B.astro || (!horaConhecida && (A.astro === 'Lua' || B.astro === 'Lua'))) continue;
      const sep = Math.abs(delta(A.longitude, B.longitude));
      const asp = ASPECTOS.find((x) => Math.abs(sep - x.angulo) <= x.orbe);
      if (asp) aspectos.push({ a: A.astro, b: B.astro, tipo: asp.tipo, orbe: Math.round(Math.abs(sep - asp.angulo) * 10) / 10 });
    }
  }
  aspectos.sort((x, y) => x.orbe - y.orbe);
  return { posicoes, casas, lugar: lugar || null, fase: faseDaLua(utcMs), horaConhecida, luaPossivel, elementos, modalidades, elementoDominante: ordem[0], elementoFraco: ordem[3], aspectos: aspectos.slice(0, 12) };
}
