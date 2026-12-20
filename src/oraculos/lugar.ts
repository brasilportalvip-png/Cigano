/**
 * Lugar de nascimento: as 5.570 cidades do Brasil com latitude e longitude, e o fuso de cada uma
 * com o horário de verão da época (banco de fusos IANA do próprio Node/navegador).
 */
import { CIDADES_BR_DADOS } from '../data/cidadesBr.js';

export type CidadeBR = [nome: string, uf: string, lat: number, lon: number];
export const CIDADES_BR = CIDADES_BR_DADOS as CidadeBR[];

export interface Lugar { nome: string; uf: string; lat: number; lon: number; fuso: string }

const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Fuso IANA pela UF (e pela longitude, nos estados com dois fusos). */
export function fusoDe(uf: string, lon: number, nome = ''): string {
  if (sem(nome) === 'fernando de noronha') return 'America/Noronha';
  switch (uf) {
    case 'BA': return 'America/Bahia';
    case 'SE': case 'AL': return 'America/Maceio';
    case 'PE': return 'America/Recife';
    case 'PB': case 'RN': case 'CE': case 'PI': case 'MA': return 'America/Fortaleza';
    case 'PA': return lon < -54.5 ? 'America/Santarem' : 'America/Belem';
    case 'AP': return 'America/Belem';
    case 'TO': return 'America/Araguaina';
    case 'MS': return 'America/Campo_Grande';
    case 'MT': return 'America/Cuiaba';
    case 'RO': return 'America/Porto_Velho';
    case 'RR': return 'America/Boa_Vista';
    case 'AM': return lon < -67.5 ? 'America/Eirunepe' : 'America/Manaus';
    case 'AC': return 'America/Rio_Branco';
    default: return 'America/Sao_Paulo';
  }
}

/** Texto "Cidade - UF" (ou "Cidade/UF", "Cidade, UF") → lugar do banco, ou null. */
export function acharCidade(texto: string | null | undefined): Lugar | null {
  const t = String(texto || '').trim();
  if (!t) return null;
  const m = /^(.+?)\s*[-/,]\s*([A-Za-z]{2})$/.exec(t);
  const nome = sem(m ? m[1] : t);
  const uf = m ? m[2].toUpperCase() : null;
  const achadas = CIDADES_BR.filter((c) => sem(c[0]) === nome && (!uf || c[1] === uf));
  if (achadas.length !== 1) return null; // sem UF e com nome repetido: não adivinha
  const [n, u, lat, lon] = achadas[0];
  return { nome: n, uf: u, lat, lon, fuso: fusoDe(u, lon, n) };
}

/** Sugestões para o campo de cidade (as que começam com o texto primeiro). */
export function sugerirCidades(texto: string, limite = 12): string[] {
  const q = sem(texto);
  if (q.length < 2) return [];
  const comeca: string[] = [], contem: string[] = [];
  for (const [n, u] of CIDADES_BR) {
    const s = sem(n);
    if (s.startsWith(q)) comeca.push(`${n} - ${u}`);
    else if (s.includes(q)) contem.push(`${n} - ${u}`);
    if (comeca.length >= limite) break;
  }
  return [...comeca, ...contem].slice(0, limite);
}

/** Diferença do fuso para UTC (minutos) naquele instante, com o horário de verão da época. */
export function offsetMinutos(fuso: string, utcMs: number): number {
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: fuso, timeZoneName: 'longOffset' }).formatToParts(new Date(utcMs));
  const v = partes.find((p) => p.type === 'timeZoneName')?.value || 'GMT';
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(v);
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0));
}

/** Hora do relógio local (data + hora) → instante UTC, respeitando o horário de verão daquele dia. */
export function localParaUtc(birthDate: string, hora: string, fuso: string): number {
  const [y, mo, d] = birthDate.split('-').map(Number);
  const [h, mi] = hora.split(':').map(Number);
  const ingenuo = Date.UTC(y, mo - 1, d, h, mi);
  let utc = ingenuo - offsetMinutos(fuso, ingenuo) * 60_000;
  utc = ingenuo - offsetMinutos(fuso, utc) * 60_000; // segunda volta acerta a troca de horário
  return utc;
}
