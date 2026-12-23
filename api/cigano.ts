import type { Request, Response } from 'express';
import { throwBuzios } from '../src/oraculos/buziosEngine.js';
import crypto from 'crypto';
import type { AuthenticatedRequest } from '../serverlib/middleware/auth.js';
import { exigirDono } from '../serverlib/middleware/dono.js';
import { firestore } from '../serverlib/_firebaseAdmin.js';
import { checkRateLimit } from '../serverlib/services/rateLimiter.js';
import { getGeminiClient, MODEL_CHAIN } from '../serverlib/services/geminiService.js';
import { trechoDoLivro } from '../serverlib/services/livrosCigano.js';
import { abrirLivro, comOrixasDoLivro, falaDeCartas, juntar, livroDaConversa, livroDasCartas, livroDoOraculo, orixasDoLivro, perguntasDoCasal, perguntasDoMapa, rawDosBuzios, type Lido } from '../serverlib/services/livroDoCigano.js';
import { oracleBookQuestions } from '../serverlib/services/bookContextService.js';
import { ehNovo, prepararNovo } from '../src/cigano/novosOraculos.js';
import { cleanSpeechText, createLiveTranscriptionToken, FROC_SPEECH_SAMPLE_RATE, synthesizeFrocSpeechStream } from '../serverlib/services/ciganoSpeech.js';
import { BARALHO_CIGANO, comInterpretacoesDoDono, embaralharBaralho } from '../src/cigano/baralho.js';
import { CARTAS_POR_JOGO, MAX_PERGUNTAS, montarAbertura, montarCruz, tirarCartas, type CartaCigano, type Tiragem } from '../src/cigano/metodo.js';
import { compararDadosNatais, limparDadosNatais, montarMapaNatal } from '../src/cigano/natal.js';
import { consultaParaTexto, perguntasUsadas, type ConsultaCigano } from '../src/cigano/consulta.js';
import { prefixoSeguro, promptDoCigano, separarResposta, type EtapaCigano } from '../src/cigano/persona.js';
import { repetirJogo, ORACULO_IDS, oraculoAstrologia, oraculoBuzios, oraculoCabala, oraculoCompatibilidade, oraculoNumerologia, oraculoOdu, oraculoTarot, promptMensagemFinal, promptOraculo, type OraculoId, type PreparoOraculo } from '../src/cigano/seteOraculos.js';

/**
 * Magia do Tarot — o Reino Encantado das Cartas: tudo do Cigano numa função só.
 * Uso exclusivo do dono (admin do Firebase ou e-mail em CIGANO_DONO_EMAILS).
 *   GET  ?op=estado | ?op=consultas | ?op=consulta&id= | ?op=cartas
 *   POST ?op=natal | ?op=abrir | ?op=cruz | ?op=pergunta | ?op=chat (SSE) | ?op=fala | ?op=escuta | ?op=cartas
 */
export const CONSULTAS = 'cigano_consultas';
export const CARTAS_DONO = 'cigano_cartas';
const ID_RE = /^cg_[a-f0-9]{24}$/;

async function interpretacoesDoDono(): Promise<Record<string, Partial<CartaCigano>>> {
  try {
    const snap = await firestore.collection(CARTAS_DONO).doc('interpretacoes').get();
    return (snap.exists ? snap.data()?.cartas : null) || {};
  } catch {
    return {};
  }
}

async function baralhoDoDono(): Promise<CartaCigano[]> {
  return comInterpretacoesDoDono(embaralharBaralho(), await interpretacoesDoDono());
}

function novaTiragem(tipo: Tiragem['tipo'], extra: Partial<Tiragem> = {}): Tiragem {
  return { id: `t_${crypto.randomBytes(6).toString('hex')}`, tipo, criadaEm: new Date().toISOString(), ...extra };
}

async function carregarConsulta(uid: string, id: string): Promise<ConsultaCigano | null> {
  if (!ID_RE.test(id)) return null;
  const snap = await firestore.collection(CONSULTAS).doc(id).get();
  const c = snap.exists ? (snap.data() as ConsultaCigano) : null;
  return c && c.donoUid === uid ? c : null;
}

async function salvarConsulta(c: ConsultaCigano): Promise<void> {
  c.atualizadaEm = new Date().toISOString();
  await firestore.collection(CONSULTAS).doc(c.id).set(JSON.parse(JSON.stringify(c)));
}

/** O que a tela recebe (sem o texto interno do mapa). */
function publica(c: ConsultaCigano) {
  const { mapaResumo, comparacoes, ...resto } = c;
  void mapaResumo; void comparacoes;
  return { ...resto, perguntasUsadas: perguntasUsadas(c), perguntasMax: MAX_PERGUNTAS };
}

function op(req: Request): string {
  return String((req.query as any)?.op || '').trim();
}

function sse(res: Response) {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  (res as any).flushHeaders?.();
  return (event: string, data: any) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function etapaValida(raw: any): EtapaCigano {
  const t = String(raw?.tipo || '');
  if (t === 'sintese_cruz' || t === 'apresentacao' || t === 'buzios' || t === 'compatibilidade') return { tipo: t };
  if (t === 'abertura') {
    const posicao = Math.round(Number(raw?.posicao));
    return posicao >= 1 && posicao <= 3 ? { tipo: 'abertura', posicao } : { tipo: 'abertura' };
  }
  if (t === 'monte') {
    const posicao = Math.round(Number(raw?.posicao));
    if (posicao >= 1 && posicao <= 5) return { tipo: 'monte', posicao };
  }
  if (t === 'pergunta') {
    const indice = Math.round(Number(raw?.indice));
    if (indice >= 1 && indice <= MAX_PERGUNTAS) return { tipo: 'pergunta', indice };
  }
  return { tipo: 'conversa' };
}

/** As cartas que a etapa vai ler. */
function cartasDaEtapa(c: ConsultaCigano, etapa: EtapaCigano): CartaCigano[] {
  const perguntas = c.tiragens.filter((t) => t.tipo === 'pergunta');
  const t = etapa.tipo === 'pergunta' ? perguntas[etapa.indice - 1] : c.tiragens.find((x) => x.tipo === (etapa.tipo === 'abertura' ? 'abertura' : 'cruz'));
  const montes = (t?.montes || []).filter((m) => !('posicao' in etapa) || !etapa.posicao || m.posicao === etapa.posicao);
  return [...montes.flatMap((m) => m.cartas), ...(t?.cartas || [])];
}

/** Os oráculos que estão abertos na tela, para a conversa e a mesa falarem da mesma consulta. */
function oraculosDaTela(raw: any, comLeitura: boolean): { fatos: string; texto: string } {
  const limpo = (v: any, n: number) => String(v ?? '').replace(/[<>]/g, '').slice(0, n);
  const lista = (Array.isArray(raw) ? raw : []).slice(0, 17)
    .map((o: any) => ({ titulo: limpo(o?.titulo, 60), fatos: limpo(o?.fatos, 900), leitura: limpo(o?.leitura, 3500) }))
    .filter((o: any) => o.titulo && o.fatos);
  const fatos = lista.map((o: any) => `${o.titulo}: ${o.fatos}`).join('\n');
  return { fatos, texto: comLeitura ? lista.map((o: any) => `=== ${o.titulo} ===\nSaiu: ${o.fatos}${o.leitura ? `\nLeitura: ${o.leitura}` : ''}`).join('\n\n') : fatos };
}

async function chat(req: AuthenticatedRequest, res: Response) {
  const uid = req.user!.uid;
  const msgs = Array.isArray(req.body?.messages) ? req.body.messages.slice(-20) : [];
  const valid = msgs.length && msgs.every((m: any) => ['user', 'assistant'].includes(m?.role) && typeof m?.content === 'string' && m.content.length <= 12000);
  if (!valid || msgs[msgs.length - 1].role !== 'user') return res.status(400).json({ error: 'Mensagem inválida.' });
  const etapa = etapaValida(req.body?.etapa);
  const consultaId = String(req.body?.consultaId || '');
  const consulta = consultaId ? await carregarConsulta(uid, consultaId) : null;
  if (consultaId && !consulta) return res.status(404).json({ error: 'Consulta não encontrada.' });
  // Apresentação antes de abrir a mesa: o retrato só com os dados natais.
  const dadosSoltos = !consulta && etapa.tipo === 'apresentacao' ? limparDadosNatais(req.body?.dados) : null;
  if (etapa.tipo === 'apresentacao' && !consulta && !dadosSoltos) return res.status(400).json({ error: 'Confira os dados natais.' });
  let textoConsulta = consulta
    ? consultaParaTexto(consulta)
    : dadosSoltos ? `MAPA NATAL DE ${dadosSoltos.fullName.toUpperCase()} (ainda sem cartas)\n${montarMapaNatal(dadosSoltos).resumo}` : null;
  const ultima = String(msgs[msgs.length - 1].content);
  // O que o livro da casa diz, conforme a etapa.
  let livroCasa: Promise<Lido> = Promise.resolve({ texto: '', paginas: [], falhou: false });
  const natais = consulta?.dados || dadosSoltos || limparDadosNatais(req.body?.pessoa);
  const tela = oraculosDaTela(req.body?.oraculos, etapa.tipo === 'conversa');
  const mapaNoLivro = () => (natais ? abrirLivro(perguntasDoMapa(natais, ['astrologia', 'numerologia', 'cabala'])) : Promise.resolve({ texto: '', paginas: [], falhou: false } as Lido));
  const doisLivros = (a: Promise<Lido>, b: Promise<Lido>) => Promise.all([a, b]).then((l) => juntar(...l));
  if (etapa.tipo === 'conversa') {
    const anterior = String(msgs.filter((m: any) => m.role === 'user').at(-2)?.content || '');
    livroCasa = livroDaConversa(ultima, anterior, { dados: natais, fatos: tela.fatos });
    if (consulta && falaDeCartas(ultima)) livroCasa = doisLivros(livroDasCartas(consulta.tiragens.flatMap((x) => [...(x.montes || []).flatMap((m) => m.cartas), ...(x.cartas || [])])), livroCasa);
  } else if (etapa.tipo === 'apresentacao') livroCasa = mapaNoLivro();
  else if (consulta && ['abertura', 'monte', 'sintese_cruz', 'pergunta'].includes(etapa.tipo)) livroCasa = doisLivros(livroDasCartas(cartasDaEtapa(consulta, etapa)), mapaNoLivro());
  // Compatibilidade amorosa direta: compara os dois mapas sem precisar abrir a mesa.
  if (etapa.tipo === 'compatibilidade') {
    const casal = req.body?.casal || {};
    const pessoa1 = limparDadosNatais(casal.a) || consulta?.dados || null;
    const pessoa2 = limparDadosNatais(casal.b);
    if (!pessoa1 || !pessoa2) return res.status(400).json({ error: 'Para a compatibilidade preciso do nome e da data de nascimento das duas pessoas.' });
    const pergunta = String(casal.pergunta || 'Como é a compatibilidade desse casal?').slice(0, 300);
livroCasa = abrirLivro([...perguntasDoCasal(pessoa1, pessoa2), { query: `amor casal união ${pergunta}`, take: 2 }]);
    textoConsulta = [
      `PERGUNTA DO DONO: ${pergunta}`,
      `MAPA NATAL DE ${pessoa1.fullName.toUpperCase()}\n${montarMapaNatal(pessoa1).resumo.slice(0, 7000)}`,
      compararDadosNatais(pessoa1, pessoa2, pergunta),
    ].join('\n\n');
  }
  // Jogo de búzios de verdade: as 16 conchas são jogadas aqui, no servidor, antes da IA interpretar.
  if (etapa.tipo === 'buzios') {
    const jogo = throwBuzios();
const lido = await abrirLivro(oracleBookQuestions(rawDosBuzios(jogo.openCount), ultima.replace(/^\[[^\]]*\]\s*/, '').slice(0, 300)));
    livroCasa = Promise.resolve(lido);
    const orixas = orixasDoLivro(lido.texto, jogo.openCount);
    const livro = jogo.openCount >= 1 ? await trechoDoLivro({ tipo: 'buzios', queda: jogo.openCount }) : '';
    const buzios = `BÚZIOS JOGADOS AGORA: ${jogo.openCount} abertos e ${jogo.closedCount} fechados — queda ${jogo.oduName}. Energia: ${jogo.oduEnergy} Conselho da queda: ${jogo.oduAdvice} Cuidado: ${jogo.oduShadow}${orixas ? ` Orixás que respondem, pelo livro da casa: ${orixas}.` : ''}${livro ? `\n\n${livro}` : ''}`;
    textoConsulta = textoConsulta ? `${textoConsulta}\n\n${buzios}` : buzios;
  }
  if (tela.texto && etapa.tipo !== 'compatibilidade') {
    const bloco = `ORÁCULOS JÁ ABERTOS NA TELA${natais ? ` PARA ${natais.fullName.toUpperCase()}` : ''} (é a mesma consulta: fale de acordo com eles, sem contradizer)\n${tela.texto}`;
    textoConsulta = textoConsulta ? `${textoConsulta}\n\n${bloco}` : bloco;
  }
  const ai: any = getGeminiClient();
  if (!ai) return res.status(503).json({ error: 'O Cigano está sem conexão agora.' });

  const lido = await livroCasa;
  const systemInstruction = promptDoCigano({
    livro: lido.texto || null,
    livroFalhou: lido.falhou,
    nowMs: Date.now(),
    nomeDono: String(req.user?.fullName || '').split(' ')[0] || null,
    consulta: textoConsulta,
    perguntasUsadas: consulta ? perguntasUsadas(consulta) : 0,
    etapa,
  });
  const contents = msgs.map((m: any) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content) }] }));
  // Folga para o raciocínio do modelo, que conta no mesmo limite.
  const maxOutputTokens = 12_000;

  const send = sse(res);
  let buffer = '';
  let sent = 0;
  let model = '';
  for (const candidate of MODEL_CHAIN) {
    let motivo = '';
    // Se a fala parou no meio, o próximo continua do ponto exato: o consulente nunca recebe metade.
    const pedido = buffer.trim()
      ? [...contents, { role: 'model', parts: [{ text: buffer }] }, { role: 'user', parts: [{ text: 'Sua fala foi cortada. Continue exatamente da letra onde parou, sem repetir nada, sem comentar o corte, até concluir.' }] }]
      : contents;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60_000);
    try {
      const stream: any = await ai.models.generateContentStream({
        model: candidate,
        contents: pedido,
        config: { systemInstruction, temperature: 0.8, maxOutputTokens, abortSignal: controller.signal },
      });
      for await (const chunk of stream) {
        motivo = String(chunk?.candidates?.[0]?.finishReason || motivo);
        const piece = typeof chunk?.text === 'string' ? chunk.text : '';
        if (!piece) continue;
        buffer += piece;
        const safe = prefixoSeguro(buffer);
        if (safe.length > sent) { send('delta', { text: safe.slice(sent) }); sent = safe.length; }
      }
      model = candidate;
      clearTimeout(timer);
      if (buffer.trim() && cortado(motivo)) continue;
      if (buffer.trim()) break;
    } catch (err: any) {
      clearTimeout(timer);
      console.warn('[Cigano] modelo falhou', candidate, String(err?.message || err).slice(0, 160));
    }
  }
  if (!buffer.trim()) { send('error', { error: 'A conexão caiu por um instante. Pede de novo?' }); return res.end(); }
  send('done', { ...separarResposta(buffer), model, livro: { paginas: lido.paginas, falhou: lido.falhou } });
  res.end();
}

/** Sobe quando a leitura muda de verdade: as guardadas no aparelho são refeitas, com o mesmo jogo. */
const VERSAO_LEITURA = 3;
const LIVRO_FECHADO = 'O livro não abriu agora, e sem ele não faço a leitura.';

/** Um dos 7 oráculos: calcula/joga agora e a IA escreve a leitura profunda daquele oráculo. */
async function oraculo(req: AuthenticatedRequest, res: Response) {
  const id = String(req.body?.id || '') as OraculoId;
  if (!ORACULO_IDS.includes(id)) return res.status(400).json({ error: 'Oráculo desconhecido.' });
  const dados = limparDadosNatais(req.body?.dados);
  if (!dados) return res.status(400).json({ error: 'Confira nome completo e data de nascimento.' });
  const outra = req.body?.outra ? limparDadosNatais(req.body.outra) : null;
  if (id === 'compatibilidade' && !outra) return res.status(400).json({ error: 'Para a compatibilidade preciso do nome e da data de nascimento da outra pessoa.' });
  const agora = Date.now();
  const pergunta = String(req.body?.pergunta || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 400);
  const baralho = id === 'tarot' ? await baralhoDoDono() : [];
  const mesmo = req.body?.jogo ? repetirJogo(id, req.body.jogo, dados, baralho, agora) : null;
  if (req.body?.jogo && !mesmo) return res.status(400).json({ error: 'Não consegui reabrir este jogo. Toque em "Jogar de novo".' });
  const preparo: PreparoOraculo | null =
    mesmo ? mesmo
    : ehNovo(id) ? prepararNovo(id, dados, agora, pergunta)
    : id === 'tarot' ? oraculoTarot(dados, baralho, agora)
      : id === 'astrologia' ? oraculoAstrologia(dados, agora)
        : id === 'numerologia' ? oraculoNumerologia(dados, agora)
          : id === 'cabala' ? oraculoCabala(dados, agora)
            : id === 'odu' ? oraculoOdu(dados, agora)
              : id === 'buzios' ? oraculoBuzios(dados, agora)
                : oraculoCompatibilidade(dados, outra, agora);
  if (!preparo) return res.status(400).json({ error: 'Faltam dados para este oráculo.' });
  const systemInstruction = promptOraculo(id, { nowMs: agora, nomeDono: String(req.user?.fullName || '').split(' ')[0] || null });
  const [livro, casa] = await Promise.all([
    trechoDoLivro(preparo.livro),
    id === 'tarot' ? livroDasCartas(preparo.jogo?.tipo === 'cartas' ? preparo.jogo.cartas.map((c) => baralho.find((b) => b.id === c.id)!) : []) : livroDoOraculo(preparo, dados, outra, pergunta),
  ]);
  const pronto = comOrixasDoLivro(preparo, casa.texto);
  const publico = { id: pronto.id, titulo: pronto.titulo, fatos: pronto.fatos, jogo: pronto.jogo || null };
  // Sem o livro não há leitura: é melhor pedir de novo do que falar por conta própria.
  if (casa.falhou) return res.json({ oraculo: publico, leitura: null, erro: LIVRO_FECHADO });
  const r = await gerarLeitura(systemInstruction, `DADOS CALCULADOS DESTE ORÁCULO:\n${pronto.base}${casa.texto ? `\n${casa.texto}` : ''}${livro ? `\n\nLIVRO ANTIGO (só completa; onde discordar, valem os TRECHOS DOS LIVROS DA CASA):\n${livro}` : ''}\n\nEscreva agora a leitura completa.`, `oráculo ${id}`);
  return res.json({ oraculo: publico, ...r, livro: { paginas: casa.paginas, falhou: false, versao: VERSAO_LEITURA } });
}

/** O modelo parou antes de terminar? (sem motivo informado, vale como terminado) */
export const cortado = (motivo?: string) => Boolean(motivo) && !/STOP|UNSPECIFIED/.test(String(motivo));

/** Português normal tem perto de 40 acentos a cada mil letras; texto sem acento tem quase nenhum. */
export const semAcentos = (t: string) => t.length > 600 && (t.match(/[áàâãéêíóôõúç]/gi)?.length || 0) / t.length < 0.012;

/** Gera uma leitura longa com a corrente de modelos (cai para o próximo se um falhar). */
async function gerarLeitura(systemInstruction: string, texto: string, rotulo: string): Promise<{ leitura: string | null; model?: string; erro?: string }> {
  const ai: any = getGeminiClient();
  if (!ai) return { leitura: null, erro: 'O Cigano está sem conexão agora.' };
  const contents = [{ role: 'user', parts: [{ text: texto }] }];
  const inicio = Date.now();
  let reserva: { leitura: string; model: string } | null = null;
  for (const candidate of MODEL_CHAIN) {
    const resta = 270_000 - (Date.now() - inicio); // a Vercel corta em 300 s
    if (resta < 30_000) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(140_000, resta));
    try {
      const r: any = await ai.models.generateContent({ model: candidate, contents, config: { systemInstruction, temperature: 0.85, maxOutputTokens: 24_000, abortSignal: controller.signal } });
      clearTimeout(timer);
      const leitura = String(r?.text || '').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').trim();
      if (cortado(r?.candidates?.[0]?.finishReason)) {
        console.warn('[Cigano]', rotulo, candidate, 'leitura cortada no meio; tenta o próximo');
        continue;
      }
      if (leitura.length > 200) {
        if (!semAcentos(leitura)) return { leitura, model: candidate };
        reserva ||= { leitura, model: candidate }; // saiu sem acento: tenta outro antes de aceitar
      }
    } catch (err: any) {
      clearTimeout(timer);
      console.warn('[Cigano]', rotulo, candidate, String(err?.message || err).slice(0, 160));
    }
  }
  if (reserva) return reserva;
  return { leitura: null, erro: 'A leitura não veio agora. Toque em "Ler de novo".' };
}

/** Mensagem final do Cigano: une as leituras dos 7 oráculos numa só história. */
async function mensagem(req: AuthenticatedRequest, res: Response) {
  const dados = limparDadosNatais(req.body?.dados);
  if (!dados) return res.status(400).json({ error: 'Confira nome completo e data de nascimento.' });
  const leituras = (Array.isArray(req.body?.leituras) ? req.body.leituras : [])
    .slice(0, 17)
    .map((l: any) => ({ titulo: String(l?.titulo || '').slice(0, 60), leitura: String(l?.leitura || '').slice(0, 60_000) }))
    .filter((l: any) => l.titulo && l.leitura.length > 100);
  if (leituras.length < 3) return res.status(400).json({ error: 'Espere os oráculos terminarem de ler antes da mensagem final.' });
  const agora = Date.now();
  const casa = await abrirLivro(perguntasDoMapa(dados, ['astrologia', 'numerologia', 'cabala']));
  if (casa.falhou) return res.json({ leitura: null, erro: LIVRO_FECHADO });
  const cab = `CONSULENTE: ${dados.fullName} · nascimento ${dados.birthDate.split('-').reverse().join('/')}${dados.birthTime ? ` às ${dados.birthTime}` : ''}${dados.birthPlace ? ` em ${dados.birthPlace}` : ''}`;
  const texto = `${cab}\n\nO QUE OS ORÁCULOS DISSERAM:\n\n${leituras.map((l: any) => `=== ${l.titulo.toUpperCase()} ===\n${l.leitura}`).join('\n\n')}${casa.texto ? `\n\nO MAPA DA PESSOA NO LIVRO DA CASA:\n${casa.texto}` : ''}\n\nEscreva agora a mensagem final do Cigano.`;
  const r = await gerarLeitura(promptMensagemFinal({ nowMs: agora, nomeDono: String(req.user?.fullName || '').split(' ')[0] || null }), texto, 'mensagem final');
  return res.json(r);
}

async function fala(res: Response, text: string) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!text) return res.status(400).json({ error: 'Texto vazio.' });
  if (!key) return res.status(503).json({ error: 'Voz indisponível.', code: 'tts_not_configured' });
  let started = false;
  try {
    for await (const audio of synthesizeFrocSpeechStream(key, text)) {
      if (!started) {
        res.status(200);
        res.setHeader('Content-Type', 'audio/l16');
        res.setHeader('X-Froc-Audio-Sample-Rate', String(FROC_SPEECH_SAMPLE_RATE));
        res.setHeader('Cache-Control', 'no-store');
        (res as any).flushHeaders?.();
        started = true;
      }
      res.write(audio);
    }
    res.end();
  } catch (err: any) {
    console.error('[Cigano] voz', err?.message);
    if (!started) return res.status(503).json({ error: 'Voz indisponível agora.', code: 'tts_unavailable' });
    res.end();
  }
}

export default async function handler(req: AuthenticatedRequest, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  const o = op(req);
  try {
    if (!(await exigirDono(req, res))) return;
    const uid = req.user!.uid;
    const limite = await checkRateLimit(`cigano:${uid}:${o}`, o === 'fala' ? 120 : 60, 60_000);
    if (!limite.allowed) return res.status(429).json({ error: 'Muitas ações em sequência. Aguarde alguns segundos.' });

    if (req.method === 'GET') {
      if (o === 'estado') return res.json({ dono: true, nome: req.user?.fullName || null });
      if (o === 'consultas') {
        const snap = await firestore.collection(CONSULTAS).where('donoUid', '==', uid).get();
        const lista = snap.docs.map((d: any) => d.data() as ConsultaCigano)
          .sort((a: ConsultaCigano, b: ConsultaCigano) => String(b.atualizadaEm).localeCompare(String(a.atualizadaEm)))
          .slice(0, 50)
          .map((c: ConsultaCigano) => ({ id: c.id, nome: c.dados.fullName, nascimento: c.dados.birthDate, atualizadaEm: c.atualizadaEm, tiragens: c.tiragens.map((t) => t.tipo), perguntasUsadas: perguntasUsadas(c) }));
        return res.json({ consultas: lista });
      }
      if (o === 'consulta') {
        const c = await carregarConsulta(uid, String((req.query as any)?.id || ''));
        return c ? res.json({ consulta: publica(c) }) : res.status(404).json({ error: 'Consulta não encontrada.' });
      }
      if (o === 'cartas') {
        const doDono = await interpretacoesDoDono();
        return res.json({ cartas: comInterpretacoesDoDono(BARALHO_CIGANO, doDono), personalizadas: Object.keys(doDono).length });
      }
      return res.status(404).json({ error: 'Operação desconhecida.' });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });

    switch (o) {
      case 'natal': {
        const dados = limparDadosNatais(req.body?.dados);
        if (!dados) return res.status(400).json({ error: 'Confira nome completo e data de nascimento.' });
        const mapa = montarMapaNatal(dados);
        return res.json({ dados, itens: mapa.itens });
      }
      case 'abrir': {
        const dados = limparDadosNatais(req.body?.dados);
        if (!dados) return res.status(400).json({ error: 'Confira nome completo e data de nascimento.' });
        const mapa = montarMapaNatal(dados);
        const agora = new Date().toISOString();
        const c: ConsultaCigano = {
          id: `cg_${crypto.randomBytes(12).toString('hex')}`,
          donoUid: uid,
          criadaEm: agora,
          atualizadaEm: agora,
          dados,
          mapaResumo: mapa.resumo,
          mapaItens: mapa.itens,
          tiragens: [novaTiragem('abertura', { montes: montarAbertura(await baralhoDoDono()) })],
        };
        await salvarConsulta(c);
        return res.status(201).json({ consulta: publica(c) });
      }
      case 'cruz': {
        const c = await carregarConsulta(uid, String(req.body?.consultaId || ''));
        if (!c) return res.status(404).json({ error: 'Consulta não encontrada.' });
        if (!c.tiragens.some((t) => t.tipo === 'abertura')) return res.status(409).json({ error: 'Abra a mesa (jogo de abertura) antes da cruz.' });
        if (!c.tiragens.some((t) => t.tipo === 'cruz')) {
          c.tiragens.push(novaTiragem('cruz', { montes: montarCruz(await baralhoDoDono()) }));
          await salvarConsulta(c);
        }
        return res.json({ consulta: publica(c) });
      }
      case 'pergunta': {
        const c = await carregarConsulta(uid, String(req.body?.consultaId || ''));
        if (!c) return res.status(404).json({ error: 'Consulta não encontrada.' });
        const pergunta = String(req.body?.pergunta || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 600);
        if (!pergunta) return res.status(400).json({ error: 'Escreva a pergunta.' });
        if (perguntasUsadas(c) >= MAX_PERGUNTAS) return res.status(409).json({ error: `As ${MAX_PERGUNTAS} perguntas desta consulta já foram feitas.`, code: 'LIMITE_PERGUNTAS' });
        const outra = req.body?.outraPessoa ? limparDadosNatais(req.body.outraPessoa) : null;
        if (req.body?.outraPessoa && !outra) return res.status(400).json({ error: 'Confira os dados natais da outra pessoa.' });
        const t = novaTiragem('pergunta', { pergunta, outraPessoa: outra, cartas: tirarCartas(await baralhoDoDono(), CARTAS_POR_JOGO) });
        c.tiragens.push(t);
        if (outra) c.comparacoes = { ...(c.comparacoes || {}), [t.id]: compararDadosNatais(c.dados, outra, pergunta) };
        await salvarConsulta(c);
        return res.json({ consulta: publica(c), tiragemId: t.id, indice: perguntasUsadas(c) });
      }
      case 'chat':
        return chat(req, res);
      case 'oraculo':
        return oraculo(req, res);
      case 'mensagem':
        return mensagem(req, res);
      case 'apagarConsulta': {
        const c = await carregarConsulta(uid, String(req.body?.id || ''));
        if (!c) return res.status(404).json({ error: 'Consulta não encontrada.' });
        await firestore.collection(CONSULTAS).doc(c.id).delete();
        return res.json({ ok: true, nome: c.dados.fullName, nascimento: c.dados.birthDate });
      }
      case 'fala':
        return fala(res, cleanSpeechText(String(req.body?.text || '')));
      case 'escuta': {
        const key = process.env.GEMINI_API_KEY?.trim();
        if (!key) return res.status(503).json({ error: 'Escuta em tempo real indisponível.' });
        return res.json(await createLiveTranscriptionToken(key));
      }
      case 'cartas': {
        const id = String(req.body?.id || '');
        if (!BARALHO_CIGANO.some((c) => c.id === id)) return res.status(400).json({ error: 'Carta inválida.' });
        const campo = (v: any) => String(v ?? '').replace(/[<>]/g, '').trim().slice(0, 2000);
        const atual = await interpretacoesDoDono();
        atual[id] = { luz: campo(req.body?.luz), sombra: campo(req.body?.sombra), conselho: campo(req.body?.conselho), minhaLeitura: campo(req.body?.minhaLeitura) };
        await firestore.collection(CARTAS_DONO).doc('interpretacoes').set({ cartas: atual, atualizadaEm: new Date().toISOString() });
        return res.json({ ok: true, carta: comInterpretacoesDoDono(BARALHO_CIGANO.filter((c) => c.id === id), atual)[0] });
      }
    }
    return res.status(404).json({ error: 'Operação desconhecida.' });
  } catch (err: any) {
    console.error('[Cigano]', o, String(err?.message || err).slice(0, 300));
    if (!res.headersSent) return res.status(500).json({ error: 'O Cigano teve um problema agora. Tente de novo.' });
    res.end();
  }
}
