/** Os 7 oráculos e o texto da consulta completa para mandar à pessoa (sem React). */
import type { DadosNatais, OraculoPublico } from './client/api.js';

export const SETE = [
  { id: 'tarot', titulo: 'Tarô de Thoth', subtitulo: 'Sete cartas abertas agora para a vida da pessoa', simbolo: '✦' },
  { id: 'astrologia', titulo: 'Astrologia', subtitulo: 'O céu do dia do nascimento: Sol, Lua e planetas', simbolo: '☉' },
  { id: 'numerologia', titulo: 'Numerologia', subtitulo: 'Os números do nome e da data', simbolo: '#' },
  { id: 'cabala', titulo: 'Cabala', subtitulo: 'O anjo guardião e a esfera da Árvore da Vida', simbolo: '✡' },
  { id: 'odu', titulo: 'Odù de Ifá', subtitulo: 'Opelê lançado agora (256 caminhos)', simbolo: '◈' },
  { id: 'buzios', titulo: 'Búzios', subtitulo: '16 búzios jogados agora', simbolo: '◉' },
  { id: 'compatibilidade', titulo: 'Compatibilidade', subtitulo: 'Os dois mapas lado a lado', simbolo: '♥' },
] as const;

/** Os oráculos do livro: a pessoa pede, o Cigano joga. */
export const NOVOS_ORACULOS = [
  { id: 'baralho_cigano', titulo: 'Baralho Cigano', subtitulo: 'Três das 36 cartas: hoje, atenção e direção', simbolo: '♣', sorteio: true },
  { id: 'baralho_tradicional', titulo: 'Baralho Tradicional', subtitulo: 'Três das 52 cartas do baralho comum', simbolo: '♠', sorteio: true },
  { id: 'buzios_completo', titulo: 'Búzios Completo', subtitulo: 'Duas quedas: a que fala e a que confirma', simbolo: '◎', sorteio: true },
  { id: 'letras', titulo: 'As 22 Letras da Cabala', subtitulo: 'Três letras: situação, desafio e direção', simbolo: 'א', sorteio: true },
  { id: 'anjos', titulo: 'Os 72 Anjos', subtitulo: 'O anjo do nascimento e o mensageiro de agora', simbolo: '☆', sorteio: true },
  { id: 'daimons', titulo: 'Os 72 Daimons', subtitulo: 'O espírito da Goetia e o anjo que o governa', simbolo: '⛧', sorteio: true },
  { id: 'lua_ceu', titulo: 'Lua e Céu de Agora', subtitulo: 'A fase da Lua e os planetas neste momento', simbolo: '☾', sorteio: false },
  { id: 'moedas', titulo: 'As Três Moedas', subtitulo: 'Seis jogadas: um dos 64 hexagramas', simbolo: '◐', sorteio: true },
  { id: 'dados', titulo: 'Os Três Dados', subtitulo: 'A soma, pelos antigos livros de sorte', simbolo: '⚄', sorteio: true },
] as const;
export type NovoOraculoId = (typeof NOVOS_ORACULOS)[number]['id'];
export const TODOS_ORACULOS = [...SETE, ...NOVOS_ORACULOS];

/** Como o Cigano escreve a leitura de cada um. */
export const ESTRUTURA_NOVOS: Record<NovoOraculoId, string> = {
  baralho_cigano: 'Se houver pergunta, comece com "Resposta:" (direta, em uma ou duas frases). Depois um bloco para cada carta, com o nome da casa como título, e em seguida "As três juntas:" (a história que elas contam), "Conselho:" e "Despertar:".',
  baralho_tradicional: 'Se houver pergunta, comece com "Resposta:" (direta, em uma ou duas frases). Depois um bloco para cada carta, com o nome da casa como título, "O naipe que manda:", "Conselho:" e "Despertar:".',
  buzios_completo: 'Blocos: "Resposta:" (só se houver pergunta), "Primeira queda:" (a principal, quem fala pela pessoa), "Segunda queda:" (completa o recado), "As duas juntas:" (se for a mesma queda, o recado está reforçado), "Quem fala:" (orixás), "Preceitos e cuidados:", "O ebó do livro:" (só se o trecho trouxer: diga o que o livro indica e que é feito pelo pai ou mãe de santo de confiança) e "Despertar:". Não invente ebó, reza nem orixá.',
  letras: 'Blocos: "Resposta:" (só se houver pergunta), "Situação:", "Desafio:", "Direção:" (em cada um: a letra, o sentido da palavra e o caminho dela na Árvore da Vida, explicados de forma simples), "As três juntas:" e "Despertar:".',
  anjos: 'Blocos: "Resposta:" (só se houver pergunta), "Seu anjo de nascimento:" (não muda: o dom, a influência boa e a contrária, como o livro traz), "O mensageiro de agora:" (saiu para este momento: o que veio dizer), "Como pedir ajuda:" (o que o livro ensina) e "Despertar:".',
  daimons: 'Blocos: "Resposta:" (só se houver pergunta), "Quem se apresentou:" (título, legiões, como aparece e o que o livro lhe atribui), "O recado:" (ligado à vida da pessoa), "O cuidado:", "O anjo que governa:" (o anjo de mesmo número, com a influência boa e a contrária) e "Despertar:". Sem ensinar pacto nem evocação.',
  lua_ceu: 'Blocos: "Resposta:" (só se houver pergunta), "A Lua de agora:" (fase e signo), "O que o momento favorece:", "O que pede espera:", "Os planetas:" (só os que pesam, com os retrógrados), "Próximas luas:" (com as datas dos dados) e "Despertar:". Ligue ao nascimento da pessoa só pelo que vier nos dados.',
  moedas: 'Blocos: "Resposta:" (só se houver pergunta), "O hexagrama:" (número, nome e o sentido que o livro traz), "As linhas que mudaram:" (só se houver: a frase de cada uma, como o livro traz), "Para onde caminha:" (só se houver segundo hexagrama), "Conselho:" e "Despertar:".',
  dados: 'Blocos curtos: "Resposta:" (direta, se houver pergunta), "O que os dados mostram:" (a soma, o sentido dela na tabela e, se houver, o número repetido), "Conselho:" e "Despertar:".',
};

export type EstadoOraculo = { status: 'carregando' | 'pronto' | 'erro'; oraculo?: OraculoPublico; leitura?: string | null; erro?: string; livro?: { paginas: string[]; falhou: boolean; versao?: number } };

const LINHA = '━━━━━━━━━━━━━━━━━━━━';
export const dataBR = (iso: string) => iso.split('-').reverse().join('/');

export function textoParaCopiar(titulo: string, e?: EstadoOraculo, numero?: number): string {
  if (!e?.oraculo || !e.leitura) return '';
  const j = e.oraculo.jogo;
  const dados = j?.tipo === 'cartas'
    ? j.cartas.map((c, i) => `${i + 1}. ${c.casa}: ${c.nome}`)
    : j?.tipo === 'pecas'
      ? j.pecas.map((c, i) => `${i + 1}. ${c.casa}: ${c.nome}`).concat(e.oraculo.fatos.map((f) => `• ${f.rotulo}: ${f.valor}`))
    : e.oraculo.fatos.map((f) => `• ${f.rotulo}: ${f.valor}`);
  return [`${numero ? `${numero}. ` : ''}${titulo.toUpperCase()}`, '', ...dados, '', e.leitura].join('\n').trim();
}

/** A consulta inteira, pronta para mandar à pessoa: ficha, os 7 oráculos e a mensagem final. */
export function consultaCompleta(dados: DadosNatais, estados: Record<string, EstadoOraculo>, mensagem: string | null, agora = new Date()): string {
  const partes = [
    NOVOS_ORACULOS.some((o) => estados[o.id]?.leitura) ? '✦ MAGIA DO TAROT — CONSULTA DOS ORÁCULOS ✦' : '✦ MAGIA DO TAROT — CONSULTA DOS 7 ORÁCULOS ✦',
    '',
    `Para: ${dados.fullName}`,
    `Nascimento: ${dataBR(dados.birthDate)}${dados.birthTime ? ` às ${dados.birthTime}` : ''}${dados.birthPlace ? ` em ${dados.birthPlace}` : ''}`,
    `Consulta feita em: ${agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
  ];
  SETE.forEach((o, i) => {
    const t = textoParaCopiar(o.titulo, estados[o.id], i + 1);
    if (t) partes.push('', LINHA, '', t);
  });
  NOVOS_ORACULOS.filter((o) => textoParaCopiar(o.titulo, estados[o.id])).forEach((o, i) => {
    partes.push('', LINHA, '', textoParaCopiar(o.titulo, estados[o.id], SETE.length + i + 1));
  });
  if (mensagem) partes.push('', LINHA, '', 'MENSAGEM FINAL DO CIGANO', '', mensagem);
  partes.push('', LINHA, '', 'Com a luz e a proteção do Cigano — Magia do Tarot.');
  return partes.join('\n');
}

