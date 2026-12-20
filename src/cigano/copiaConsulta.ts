/** Os 7 oráculos e o texto da consulta completa para mandar à pessoa (sem React). */
import type { DadosNatais, OraculoPublico } from './client/api.js';

export const SETE = [
  { id: 'tarot', titulo: 'Tarô de Thoth', subtitulo: 'Sete cartas abertas agora para a vida da pessoa', simbolo: '✦' },
  { id: 'astrologia', titulo: 'Astrologia', subtitulo: 'O céu do dia do nascimento: Sol, Lua e planetas', simbolo: '☉' },
  { id: 'numerologia', titulo: 'Numerologia', subtitulo: 'Os números do nome e da data', simbolo: '#' },
  { id: 'cabala', titulo: 'Cabala', subtitulo: 'O anjo guardião e a esfera da Árvore da Vida', simbolo: '✡' },
  { id: 'odu', titulo: 'Odù de Ifá', subtitulo: 'Odù de nascimento e opelê lançado agora (256 caminhos)', simbolo: '◈' },
  { id: 'buzios', titulo: 'Búzios', subtitulo: '16 búzios jogados agora', simbolo: '◉' },
  { id: 'compatibilidade', titulo: 'Compatibilidade', subtitulo: 'Os dois mapas lado a lado', simbolo: '♥' },
] as const;

export type EstadoOraculo = { status: 'carregando' | 'pronto' | 'erro'; oraculo?: OraculoPublico; leitura?: string | null; erro?: string };

const LINHA = '━━━━━━━━━━━━━━━━━━━━';
export const dataBR = (iso: string) => iso.split('-').reverse().join('/');

export function textoParaCopiar(titulo: string, e?: EstadoOraculo, numero?: number): string {
  if (!e?.oraculo || !e.leitura) return '';
  const j = e.oraculo.jogo;
  const dados = j?.tipo === 'cartas'
    ? j.cartas.map((c, i) => `${i + 1}. ${c.casa}: ${c.nome}`)
    : e.oraculo.fatos.map((f) => `• ${f.rotulo}: ${f.valor}`);
  return [`${numero ? `${numero}. ` : ''}${titulo.toUpperCase()}`, '', ...dados, '', e.leitura].join('\n').trim();
}

/** A consulta inteira, pronta para mandar à pessoa: ficha, os 7 oráculos e a mensagem final. */
export function consultaCompleta(dados: DadosNatais, estados: Record<string, EstadoOraculo>, mensagem: string | null, agora = new Date()): string {
  const partes = [
    '✦ MAGIA DO TAROT — CONSULTA DOS 7 ORÁCULOS ✦',
    '',
    `Para: ${dados.fullName}`,
    `Nascimento: ${dataBR(dados.birthDate)}${dados.birthTime ? ` às ${dados.birthTime}` : ''}${dados.birthPlace ? ` em ${dados.birthPlace}` : ''}`,
    `Consulta feita em: ${agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
  ];
  SETE.forEach((o, i) => {
    const t = textoParaCopiar(o.titulo, estados[o.id], i + 1);
    if (t) partes.push('', LINHA, '', t);
  });
  if (mensagem) partes.push('', LINHA, '', 'MENSAGEM FINAL DO CIGANO', '', mensagem);
  partes.push('', LINHA, '', 'Com a luz e a proteção do Cigano — Magia do Tarot.');
  return partes.join('\n');
}

