/**
 * Os 9 oráculos do livro, além dos 7 da consulta (só do servidor). Cada um joga ou calcula de verdade
 * e devolve os fatos, o que aparece na tela e a base que a leitura usa. Nada é inventado depois.
 */
import { drawAngel, guardianAngel } from '../oraculos/angelsEngine.js';
import { drawBaralhoCigano } from '../oraculos/baralhoCiganoEngine.js';
import { drawBaralhoTradicional } from '../oraculos/baralhoTradicionalEngine.js';
import { MERINDILOGUN_ODUS } from '../oraculos/buziosEngine.js';
import { QUEDAS_BUZIOS } from '../oraculos/buzios-supremo.js';
import { diceText, rollThreeDice } from '../oraculos/dadosEngine.js';
import { drawDaimon } from '../oraculos/daimonsEngine.js';
import { drawHebrewLetters } from '../oraculos/hebrewLettersEngine.js';
import { castThreeCoins, coinsText } from '../oraculos/moedasEngine.js';
import { readSky } from '../oraculos/skyEngine.js';
import { mapaAstral } from '../oraculos/efemerides.js';
import { acharCidade } from '../oraculos/lugar.js';
import type { BuziosResult } from '../types/spiritual.js';
import { NOVOS_ORACULOS, type NovoOraculoId } from './copiaConsulta.js';
import type { DadosNatais } from './natal.js';
import { cabecalho, jogarBuzios, type Fato, type PreparoOraculo } from './seteOraculos.js';

const NAIPE: Record<string, string> = { Copas: '♥', Ouros: '♦', Espadas: '♠', Paus: '♣' };
const DADO = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

/** Uma queda de 16 búzios no formato dos motores. */
export function queda(): BuziosResult & { conchas: boolean[] } {
  const conchas = jogarBuzios();
  const abertos = conchas.filter(Boolean).length;
  const odu = MERINDILOGUN_ODUS[abertos];
  return { conchas, openCount: abertos, closedCount: 16 - abertos, oduName: odu.name, oduEnergy: odu.energy, oduAdvice: odu.advice, oduShadow: odu.shadow } as BuziosResult & { conchas: boolean[] };
}

const nomeDaQueda = (abertos: number) => (QUEDAS_BUZIOS as any[]).find((x) => x.queda === abertos)?.nome || MERINDILOGUN_ODUS[abertos]?.name || '—';
const orixasDaQueda = (abertos: number): string[] => (QUEDAS_BUZIOS as any[]).find((x) => x.queda === abertos)?.orixas || [];

export function ehNovo(id: string): id is NovoOraculoId {
  return NOVOS_ORACULOS.some((o) => o.id === id);
}

export function prepararNovo(id: NovoOraculoId, dados: DadosNatais, nowMs: number, pergunta: string): PreparoOraculo {
  const titulo = NOVOS_ORACULOS.find((o) => o.id === id)!.titulo;
  const topo = [cabecalho(dados, nowMs), pergunta ? `PERGUNTA DA PESSOA: "${pergunta}"` : 'SEM PERGUNTA: leitura geral para o momento da pessoa.'];
  const pronto = (fatos: Fato[], linhas: string[], extra: Partial<PreparoOraculo>): PreparoOraculo => ({ id, titulo, fatos, base: [...topo, ...linhas].join('\n'), ...extra });

  switch (id) {
    case 'baralho_cigano': {
      const jogo = drawBaralhoCigano(3);
      return pronto([], ['TRÊS CARTAS DO BARALHO CIGANO (36 cartas, embaralhadas e tiradas agora):',
        ...jogo.cards.map((c) => `${c.label.toUpperCase()}: ${c.card.number} — ${c.card.name} · ${c.card.keyword}. ${c.card.meaning} Conselho: ${c.card.advice}`)],
      { raw: { baralhoCigano: jogo }, jogo: { tipo: 'pecas', pecas: jogo.cards.map((c) => ({ casa: c.label, simbolo: String(c.card.number), nome: c.card.name })) } });
    }
    case 'baralho_tradicional': {
      const jogo = drawBaralhoTradicional(3);
      return pronto([], ['TRÊS CARTAS DO BARALHO COMUM (52 cartas, embaralhadas e tiradas agora):',
        ...jogo.cards.map((c) => `${c.label.toUpperCase()}: ${c.card.name} · ${c.card.domain}. ${c.card.meaning} Conselho: ${c.card.advice}`),
        `Naipe que mais saiu: ${jogo.dominantSuit}`],
      { raw: { baralhoTradicional: jogo }, jogo: { tipo: 'pecas', pecas: jogo.cards.map((c) => ({ casa: c.label, simbolo: `${c.card.rank === 'Ás' ? 'A' : c.card.rank.length > 2 ? c.card.rank[0] : c.card.rank}${NAIPE[c.card.suit]}`, nome: c.card.name, vermelho: c.card.suit === 'Copas' || c.card.suit === 'Ouros' })) } });
    }
    case 'buzios_completo': {
      const a = queda(), b = queda();
      const linha = (r: string, q: ReturnType<typeof queda>) => `${r}: ${q.openCount} abertos e ${q.closedCount} fechados → ${nomeDaQueda(q.openCount)}. ${q.oduEnergy} Conselho: ${q.oduAdvice} Cuidado: ${q.oduShadow} Orixás: ${orixasDaQueda(q.openCount).join(', ') || '—'}`;
      return pronto([
        { rotulo: 'Primeira queda', valor: nomeDaQueda(a.openCount), detalhe: `${a.openCount} abertos · ${orixasDaQueda(a.openCount).join(', ')}` },
        { rotulo: 'Segunda queda', valor: nomeDaQueda(b.openCount), detalhe: `${b.openCount} abertos · ${orixasDaQueda(b.openCount).join(', ')}` },
      ], ['DUAS QUEDAS DE BÚZIOS (16 conchas cada, jogadas agora):', linha('PRIMEIRA (principal)', a), linha('SEGUNDA (completa)', b), a.openCount === b.openCount ? 'As duas quedas são a mesma: o recado está reforçado.' : ''].filter(Boolean),
      {
        raw: { buzios: a, buziosSegundaCaida: b },
        ...(a.openCount >= 1 ? { livro: { tipo: 'buzios' as const, queda: a.openCount, orixas: orixasDaQueda(a.openCount) } } : {}),
        jogo: { tipo: 'quedas', quedas: [a, b].map((q, i) => ({ rotulo: i ? 'Segunda queda' : 'Primeira queda', conchas: q.conchas, abertos: q.openCount, fechados: q.closedCount, queda: nomeDaQueda(q.openCount) })) },
      });
    }
    case 'letras': {
      const letras = drawHebrewLetters();
      return pronto([], ['TRÊS LETRAS HEBRAICAS (sorteadas agora entre as 22):',
        ...letras.map(({ label, letter: l }) => `${label.toUpperCase()}: ${l.name} (${l.letter}), valor ${l.value}, sentido da palavra: ${l.meaning}; caminho ${l.path}, entre ${l.between}; arcano: ${l.arcanum}`)],
      { raw: { letras }, jogo: { tipo: 'pecas', pecas: letras.map(({ label, letter }) => ({ casa: label, simbolo: letter.letter, nome: `${letter.name} · ${letter.meaning}` })) } });
    }
    case 'anjos': {
      // O anjo do nascimento é o mesmo que aparece na Cabala desta consulta.
      const guardiao = guardianAngel(dados.birthDate, dados.birthTime);
      const mensageiro = drawAngel();
      return pronto([
        { rotulo: 'Anjo do nascimento', valor: `${guardiao.name} (nº ${guardiao.number})`, detalhe: guardiao.period },
        { rotulo: 'Mensageiro de agora', valor: `${mensageiro.name} (nº ${mensageiro.number})`, detalhe: mensageiro.choir },
      ], [`ANJO DO NASCIMENTO (não muda): ${guardiao.name}, número ${guardiao.number} dos 72, coro ${guardiao.choir}, período ${guardiao.period}`,
        `ANJO MENSAGEIRO (saiu agora): ${mensageiro.name}, número ${mensageiro.number} dos 72, coro ${mensageiro.choir}, arcanjo ${mensageiro.archangel}`],
      { raw: { anjos: { guardiao, mensageiro } } });
    }
    case 'daimons': {
      const d = drawDaimon();
      return pronto([
        { rotulo: 'Quem se apresentou', valor: `${d.name} (nº ${d.number})`, detalhe: d.title },
        { rotulo: 'Anjo que governa', valor: d.balancingAngel.name, detalhe: d.balancingAngel.choir },
      ], [`DAIMON DA GOETIA (saiu agora entre os 72): ${d.name}, número ${d.number}, ${d.title}`, `ANJO DE MESMO NÚMERO, que o governa: ${d.balancingAngel.name}, coro ${d.balancingAngel.choir}`], { raw: { daimon: d } });
    }
    case 'lua_ceu': {
      const c = readSky(new Date(nowMs));
      const m = mapaAstral(dados.birthDate, dados.birthTime, acharCidade(dados.birthPlace));
      const signo = (astro: string) => m.posicoes.find((p) => p.astro === astro)?.signo;
      return pronto([
        { rotulo: 'Lua', valor: `${c.phase} em ${c.moonSign}`, detalhe: `${c.illumination}% iluminada` },
        { rotulo: 'Sol', valor: c.sunSign },
        ...c.planets.map((p) => ({ rotulo: p.name, valor: `${p.sign}${p.retrograde ? ' ℞' : ''}` })),
        ...c.nextPhases.map((p) => ({ rotulo: p.name, valor: p.date })),
      ], ['O CÉU DESTE MOMENTO (posições reais, zodíaco tropical):', `Lua: ${c.phase}, ${c.illumination}% iluminada, em ${c.moonSign}. Sol em ${c.sunSign}.`,
        `Planetas: ${c.planets.map((p) => `${p.name} em ${p.sign}${p.retrograde ? ' (retrógrado)' : ''}`).join('; ')}`,
        `Próximas fases: ${c.nextPhases.map((p) => `${p.name} em ${p.date}`).join('; ')}`,
        `NO NASCIMENTO DA PESSOA: Sol em ${signo('Sol')}${m.horaConhecida || m.luaPossivel.length < 2 ? `, Lua em ${signo('Lua')}` : ''}`], { raw: { ceu: c } });
    }
    case 'moedas': {
      const j = castThreeCoins();
      return pronto([
        { rotulo: 'Hexagrama', valor: `${j.hexagram.number}. ${j.hexagram.name}`, detalhe: `${j.hexagram.above} sobre ${j.hexagram.below}` },
        { rotulo: j.changing.length === 1 ? 'Linha que mudou' : 'Linhas que mudaram', valor: j.changing.join(', ') || 'nenhuma' },
        ...(j.second ? [{ rotulo: 'Para onde caminha', valor: `${j.second.number}. ${j.second.name}`, detalhe: `${j.second.above} sobre ${j.second.below}` }] : []),
      ], ['TRÊS MOEDAS JOGADAS AGORA:', coinsText(j)],
      { raw: { moedas: j }, jogo: { tipo: 'pecas', pecas: j.throws.map((t, i) => ({ casa: `${i + 1}ª linha`, simbolo: t.value % 2 ? '━━━' : '━ ━', nome: `${t.coins.join(', ')} (${t.value})` })) } });
    }
    case 'dados': {
      const j = rollThreeDice();
      return pronto([{ rotulo: 'Soma', valor: String(j.total), detalhe: j.meaning }, ...(j.repeated ? [{ rotulo: 'Número repetido', valor: String(j.repeated), detalhe: 'notícia de longe' }] : [])],
        ['TRÊS DADOS JOGADOS AGORA:', diceText(j)],
        { raw: { dados: j }, jogo: { tipo: 'pecas', pecas: j.dice.map((d, i) => ({ casa: `Dado ${i + 1}`, simbolo: DADO[d], nome: String(d) })) } });
    }
  }
}
