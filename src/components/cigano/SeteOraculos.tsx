/**
 * Os 7 oráculos do Cigano, abertos um embaixo do outro. Os dados da pessoa são digitados uma vez
 * e os 6 oráculos da pessoa saem juntos; a compatibilidade pede os dados da outra pessoa.
 * Cada bloco mostra o jogo (cartas, búzios, opelê), os dados calculados e a leitura profunda.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Plus, RefreshCw } from 'lucide-react';
import { cigano, type DadosNatais, type JogoOraculo, type OraculoPublico } from '../../cigano/client/api.js';
import { BotaoCopiar, TextoComRotulos } from './Mesa.js';
import { CampoCidade } from './CampoCidade.js';
import { NOVOS_ORACULOS, SETE, TODOS_ORACULOS, consultaCompleta, dataBR, textoParaCopiar, type EstadoOraculo } from '../../cigano/copiaConsulta.js';
export { SETE, consultaCompleta };



type Estado = EstadoOraculo;

const SORTEIAM = new Set<string>(['tarot', 'odu', 'buzios', ...NOVOS_ORACULOS.filter((o) => o.sorteio).map((o) => o.id)]);

const chaveDe = (d: DadosNatais) => `cigano7:${d.fullName}|${d.birthDate}|${d.birthTime || ''}`;

/** Versão da leitura que o servidor escreve hoje (VERSAO_LEITURA em api/cigano.ts). */
const VERSAO_LEITURA = 3;
/** As mensagens finais guardadas antes disto podiam ter saído de leituras antigas: não são mais usadas. */
const CHAVE_FINAL = ':final:livro';
/** Os três que sorteiam e podem ser relidos com o mesmo jogo. */
const RELE_MESMO_JOGO = new Set(['tarot', 'odu', 'buzios']);
/** Leitura guardada de antes das correções do livro: é refeita sozinha, com o mesmo jogo. */
export const leituraAntiga = (e?: Estado) => Boolean(e?.oraculo && e.leitura && (e.livro?.versao || 0) < VERSAO_LEITURA);

function guardado(d: DadosNatais): Record<string, Estado> {
  try {
    const raw = localStorage.getItem(chaveDe(d));
    const v = raw ? JSON.parse(raw) : null;
    if (!v || Date.now() - v.em >= 7 * 86_400_000) return {};
    return v.estados;
  } catch {
    return {};
  }
}

function guardar(d: DadosNatais, estados: Record<string, Estado>) {
  try {
    const prontos = Object.fromEntries(Object.entries(estados).filter(([, e]) => e.status === 'pronto' && e.leitura));
    // Releitura que falhou não apaga o que já estava guardado: o jogo da pessoa não se perde.
    const antes = guardado(d);
    for (const [id, e] of Object.entries(estados)) if (e.status !== 'pronto' && antes[id]) (prontos as Record<string, Estado>)[id] = antes[id];
    localStorage.setItem(chaveDe(d), JSON.stringify({ em: Date.now(), estados: prontos }));
  } catch { /* sem armazenamento */ }
}

function Marcas({ marcas }: { marcas: number[] }) {
  // perna esquerda | perna direita (a direita manda)
  return (
    <div className="inline-grid grid-cols-2 gap-x-5 gap-y-1.5 font-black text-[#f5d67a] text-lg leading-none" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="contents">
          <span className="text-center">{marcas[4 + i] === 1 ? 'I' : 'I I'}</span>
          <span className="text-center">{marcas[i] === 1 ? 'I' : 'I I'}</span>
        </span>
      ))}
    </div>
  );
}

export function JogoVisual({ jogo }: { jogo: JogoOraculo }) {
  if (jogo.tipo === 'cartas') {
    return (
      <div className="flex gap-2 overflow-x-auto pb-1" data-testid="jogo-cartas">
        {jogo.cartas.map((c, i) => (
          <figure key={c.id} className="shrink-0 w-[84px] text-center">
            <div className="aspect-[2/3] rounded-lg overflow-hidden border border-[#d4a937]/50 bg-black shadow-[0_0_18px_-6px_rgba(245,214,122,0.7)]">
              {c.imagem ? <img src={c.imagem} alt={c.nome} loading="lazy" className="w-full h-full object-cover" /> : null}
            </div>
            <figcaption className="mt-1 text-[10px] leading-tight text-slate-300"><span className="block text-[#f5d67a] font-bold">{i + 1}. {c.casa}</span>{c.nome}</figcaption>
          </figure>
        ))}
      </div>
    );
  }
  if (jogo.tipo === 'buzios') {
    return (
      <div data-testid="jogo-buzios">
        <div className="grid grid-cols-8 gap-1.5 max-w-xs">
          {jogo.conchas.map((aberto, i) => (
            <span key={i} title={aberto ? 'aberto' : 'fechado'}
              className={`h-6 w-6 rounded-full border ${aberto ? 'bg-[#f6efdc] border-[#d4a937] shadow-[inset_0_0_0_2px_#f6efdc,inset_0_0_0_3px_#8a6a2a]' : 'bg-[#3a2a1a] border-[#6b5434]'}`} />
          ))}
        </div>
        <p className="mt-2 text-sm text-slate-200"><b className="text-[#f5d67a]">{jogo.abertos}</b> abertos e <b>{jogo.fechados}</b> fechados — queda <b className="text-[#f5d67a]">{jogo.queda}</b></p>
      </div>
    );
  }
  if (jogo.tipo === 'pecas') {
    return (
      <div className="flex flex-wrap gap-2" data-testid="jogo-pecas">
        {jogo.pecas.map((p, i) => (
          <figure key={i} className="w-[96px] text-center">
            <div className="grid h-[112px] place-items-center rounded-lg border border-[#d4a937]/60 bg-gradient-to-b from-[#f6efdc] to-[#e2d3a8] shadow-[0_0_18px_-6px_rgba(245,214,122,0.7)]">
              <span className={`text-[40px] font-black leading-none ${p.vermelho ? 'text-[#a3161c]' : 'text-[#20140c]'}`}>{p.simbolo}{'\uFE0E'}</span>
            </div>
            <figcaption className="mt-1 text-[11px] leading-tight text-slate-300"><span className="block text-[#f5d67a] font-bold">{p.casa}</span>{p.nome}</figcaption>
          </figure>
        ))}
      </div>
    );
  }
  if (jogo.tipo === 'quedas') {
    return (
      <div className="flex flex-wrap gap-6" data-testid="jogo-quedas">
        {jogo.quedas.map((q) => (
          <div key={q.rotulo}>
            <p className="mb-2 text-[10px] uppercase tracking-widest text-slate-400">{q.rotulo}</p>
            <JogoVisual jogo={{ tipo: 'buzios', ...q }} />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-6 items-start" data-testid="jogo-opele">
      <div className="text-center">
        <p className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">Opelê de agora</p>
        <Marcas marcas={jogo.jogo.marcas} />
        <p className="mt-2 text-sm font-bold text-[#f5d67a]">{jogo.jogo.nome}</p>
        <p className="text-[10px] text-slate-500">caminho {jogo.jogo.numero} de 256</p>
      </div>
    </div>
  );
}

/** Ficha da pessoa, no topo: os dados e o principal de cada oráculo assim que sai. */
function Ficha({ dados, estados }: { dados: DadosNatais; estados: Record<string, Estado> }) {
  const fato = (id: string, rotulo: string) => estados[id]?.oraculo?.fatos.find((f) => f.rotulo === rotulo)?.valor;
  const itens: Array<[string, string | undefined]> = [
    ['Nascimento', `${dataBR(dados.birthDate)}${dados.birthTime ? ` às ${dados.birthTime}` : ' · hora não informada'}`],
    ['Cidade', dados.birthPlace || 'não informada'],
    ['Sol', fato('astrologia', 'Sol')],
    ['Lua', fato('astrologia', 'Lua')],
    ['Ascendente', fato('astrologia', 'Ascendente')],
    ['Caminho de vida', fato('numerologia', 'Destino (caminho de vida)') || fato('numerologia', 'Caminho de vida')],
    ['Anjo guardião', fato('cabala', 'Anjo guardião')],
  ];
  return (
    <div data-testid="ficha-pessoa" className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
      {itens.filter(([, v]) => v).map(([r, v]) => (
        <div key={r} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-400">{r}</p>
          <p className="text-sm font-bold text-slate-100 leading-snug">{v}</p>
        </div>
      ))}
    </div>
  );
}

function FormOutra({ onSubmit }: { onSubmit: (d: DadosNatais) => void }) {
  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const inp = 'w-full h-11 rounded-xl bg-black/60 border border-[#d4a937]/40 px-3 text-sm text-slate-100';
  return (
    <form data-testid="form-compatibilidade" className="grid gap-2 sm:grid-cols-[1fr_auto_auto]"
      onSubmit={(e) => { e.preventDefault(); if (fullName.trim().length >= 2 && birthDate) onSubmit({ fullName: fullName.trim(), birthDate, birthTime: birthTime || null, birthPlace: birthPlace.trim() || null }); }}>
      <input className={inp} placeholder="Nome completo da outra pessoa" value={fullName} onChange={(e) => setFullName(e.target.value)} aria-label="Nome da outra pessoa" />
      <input className={inp} type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} aria-label="Data de nascimento da outra pessoa" />
      <input className={inp} type="time" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} aria-label="Hora (se souber)" />
      <div className="sm:col-span-2"><CampoCidade valor={birthPlace} onChange={setBirthPlace} className={inp} /></div>
      <button type="submit" className="h-11 px-4 rounded-xl bg-[#d4a937] text-black font-black text-sm cursor-pointer">Comparar</button>
    </form>
  );
}

/** Pedido vindo da voz do Cigano (cada pedido novo tem um número "n" diferente). */
export interface ComandoOraculos { n: number; tipo: 'copiar' | 'jogar_tudo' | 'ler' | 'ver' | 'mensagem_final' | 'comparar'; alvo?: string; outra?: DadosNatais }

/** Remove do aparelho as leituras guardadas de uma pessoa (ao apagar a consulta). */
export function apagarLeiturasGuardadas(nome: string, nascimento: string) {
  try {
    const prefixo = `cigano7:${nome}|${nascimento}|`;
    for (const k of Object.keys(localStorage)) if (k.startsWith(prefixo)) localStorage.removeItem(k);
  } catch { /* sem armazenamento */ }
}

/** As páginas do livro usadas na leitura. Só aparece na tela do dono; não vai na cópia. */
export function PaginasDoLivro({ livro }: { livro?: { paginas: string[]; falhou: boolean } }) {
  if (livro?.falhou) return <p className="mt-2 text-[11px] text-pink-300" data-testid="livro-fechado">O livro não abriu nesta resposta. Peça de novo.</p>;
  if (!livro?.paginas.length) return null;
  const mostra = livro.paginas.slice(0, 8).join(', ');
  return <p className="mt-2 text-[11px] text-slate-400" data-testid="paginas-do-livro">Lido no livro: p. {mostra}{livro.paginas.length > 8 ? ` e mais ${livro.paginas.length - 8}` : ''}</p>;
}

/** O que já foi lido para esta pessoa, para a conversa falar da mesma consulta. */
export function oraculosNaTela(dados: DadosNatais): Array<{ titulo: string; fatos: string; leitura: string }> {
  const salvos = guardado(dados);
  return TODOS_ORACULOS.flatMap((o) => {
    const e = salvos[o.id];
    if (!e?.oraculo) return [];
    const j = e.oraculo.jogo;
    const saiu = j?.tipo === 'cartas' || j?.tipo === 'pecas' ? (j.tipo === 'cartas' ? j.cartas : j.pecas).map((c) => `${c.casa}: ${c.nome}`) : j?.tipo === 'opele' ? [`Odù que saiu: ${j.jogo.nome}`] : [];
    const fatos = [...saiu, ...e.oraculo.fatos.map((f) => `${f.rotulo}: ${f.valor}`)].join('; ');
    return fatos ? [{ titulo: o.titulo, fatos: fatos.slice(0, 900), leitura: (e.leitura || '').slice(0, 3500) }] : [];
  });
}

export function SeteOraculos({ dados, comando, onAviso, onNova }: { dados: DadosNatais; comando?: ComandoOraculos | null; onAviso?: (texto: string) => void; onNova?: () => void }) {
  const [estados, setEstados] = useState<Record<string, Estado>>(() => guardado(dados));
  const [outra, setOutra] = useState<DadosNatais | null>(null);
  const [final, setFinal] = useState<Estado>({ status: 'carregando' });
  const atual = useRef(dados);
  atual.current = dados;

  const perguntaRef = useRef('');
  const [pergunta, setPergunta] = useState('');
  perguntaRef.current = pergunta;

  const ler = useCallback(async (id: string, outraPessoa?: DadosNatais | null, mesmoJogo?: Estado['oraculo']) => {
    const alvo = atual.current;
    setEstados((s) => ({ ...s, [id]: { status: 'carregando', oraculo: s[id]?.oraculo } }));
    try {
      const novo = NOVOS_ORACULOS.some((o) => o.id === id);
      const r = await cigano.oraculo(id, alvo, outraPessoa, novo ? perguntaRef.current.trim() : undefined, mesmoJogo?.jogo);
      if (atual.current !== alvo) return;
      setEstados((s) => {
        const novo = { ...s, [id]: { status: r.leitura ? 'pronto' : 'erro', oraculo: r.oraculo, leitura: r.leitura, erro: r.erro, livro: r.livro } as Estado };
        guardar(alvo, novo);
        return novo;
      });
    } catch (e: any) {
      if (atual.current !== alvo) return;
      setEstados((s) => ({ ...s, [id]: { status: 'erro', oraculo: s[id]?.oraculo, erro: e?.message || 'Não deu agora.' } }));
    }
  }, []);

  const lerFinal = useCallback(async (est: Record<string, Estado>) => {
    const alvo = atual.current;
    const leituras = TODOS_ORACULOS.filter((o) => est[o.id]?.status === 'pronto' && est[o.id]?.leitura).map((o) => ({ titulo: o.titulo, leitura: est[o.id]!.leitura! }));
    setFinal({ status: 'carregando' });
    try {
      const r = await cigano.mensagemFinal(alvo, leituras);
      if (atual.current !== alvo) return;
      setFinal(r.leitura ? { status: 'pronto', leitura: r.leitura } : { status: 'erro', erro: r.erro });
      if (r.leitura) try { localStorage.setItem(`${chaveDe(alvo)}${CHAVE_FINAL}`, r.leitura); } catch { /* ignora */ }
    } catch (e: any) {
      if (atual.current === alvo) setFinal({ status: 'erro', erro: e?.message || 'Não deu agora.' });
    }
  }, []);

  useEffect(() => {
    const salvos = guardado(dados);
    setEstados(salvos);
    setOutra(null);
    setPergunta('');
    const antigas = SETE.filter((o) => o.id !== 'compatibilidade' && leituraAntiga(salvos[o.id]));
    let fin: string | null = null;
    // Se alguma leitura vai ser refeita pelo livro, a mensagem final também é escrita de novo.
    try { fin = antigas.length ? null : localStorage.getItem(`${chaveDe(dados)}${CHAVE_FINAL}`); } catch { /* sem armazenamento */ }
    setFinal(fin ? { status: 'pronto', leitura: fin } : { status: 'carregando' });
    for (const o of SETE) {
      if (o.id === 'compatibilidade') continue;
      if (!salvos[o.id]) void ler(o.id);
      else if (leituraAntiga(salvos[o.id])) void ler(o.id, null, RELE_MESMO_JOGO.has(o.id) ? salvos[o.id].oraculo : undefined);
    }
  }, [dados.fullName, dados.birthDate, dados.birthTime, dados.birthPlace, ler]);

  // A mensagem final sai sozinha quando os 6 oráculos da pessoa terminam
  const seisProntos = SETE.filter((o) => o.id !== 'compatibilidade').every((o) => estados[o.id] && estados[o.id].status !== 'carregando' && !leituraAntiga(estados[o.id]));
  const algumPronto = SETE.some((o) => estados[o.id]?.status === 'pronto');
  const pedidoFinal = useRef('');
  useEffect(() => {
    const chave = chaveDe(dados);
    if (seisProntos && algumPronto && final.status === 'carregando' && pedidoFinal.current !== chave) {
      pedidoFinal.current = chave;
      void lerFinal(estados);
    }
  }, [seisProntos, algumPronto, final.status, estados, dados, lerFinal]);

  const primeiro = dados.fullName.split(' ')[0];
  const copiarTudo = () => consultaCompleta(dados, estados, final.status === 'pronto' ? final.leitura || null : null);
  const tudoPronto = seisProntos && final.status === 'pronto';
  const jogarTudo = () => {
    try { localStorage.removeItem(`${chaveDe(dados)}${CHAVE_FINAL}`); } catch { /* ignora */ }
    pedidoFinal.current = '';
    setFinal({ status: 'carregando' });
    for (const o of SETE) if (o.id !== 'compatibilidade') void ler(o.id);
    if (outra) void ler('compatibilidade', outra);
  };

  // Pedidos por voz: copiar, jogar de novo, ler um oráculo, ir até ele, mensagem final, comparar
  const ultimoComando = useRef(0);
  useEffect(() => {
    if (!comando || comando.n === ultimoComando.current) return;
    ultimoComando.current = comando.n;
    const ir = (id: string) => document.querySelector(`[data-testid="${id === 'mensagem_final' ? 'mensagem-final' : `oraculo-${id}`}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (comando.tipo === 'copiar') {
      const texto = copiarTudo();
      void navigator.clipboard?.writeText(texto).then(
        () => onAviso?.(tudoPronto ? 'Consulta completa copiada. É só colar e enviar.' : 'Copiei o que já saiu; a consulta ainda está sendo lida.'),
        () => { document.querySelector('[data-testid="copiar-sete"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); onAviso?.('O navegador não deixou copiar pela voz. Toque em "Copiar consulta completa".'); },
      );
    } else if (comando.tipo === 'jogar_tudo') jogarTudo();
    else if (comando.tipo === 'ler' && comando.alvo && comando.alvo !== 'compatibilidade') { void ler(comando.alvo); ir(comando.alvo); }
    else if (comando.tipo === 'ver' && comando.alvo) ir(comando.alvo);
    else if (comando.tipo === 'mensagem_final') { ir('mensagem_final'); if (seisProntos) { pedidoFinal.current = chaveDe(dados); void lerFinal(estados); } }
    else if (comando.tipo === 'comparar' && comando.outra) { setOutra(comando.outra); void ler('compatibilidade', comando.outra); ir('compatibilidade'); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comando?.n]);

  const blocoDoOraculo = (o: (typeof TODOS_ORACULOS)[number], numero?: number) => {
    const e = estados[o.id];
    return (
      <article key={o.id} data-testid={`oraculo-${o.id}`} className="rounded-2xl border border-[#d4a937]/35 bg-gradient-to-b from-[#140c08]/90 to-black/80 p-4 sm:p-5 shadow-[0_0_40px_-18px_rgba(245,214,122,0.6)]">
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <span className="grid place-items-center h-10 w-10 rounded-full border border-[#d4a937]/60 text-[#f5d67a] text-lg font-black shrink-0">{o.simbolo}{'\uFE0E'}</span>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#f5d67a]">{numero ? `${numero}. ` : ''}{o.titulo}</h2>
              <p className="text-xs text-slate-400">{o.subtitulo}</p>
            </div>
          </div>
          {e?.oraculo && (
            <div className="flex flex-wrap gap-1.5 shrink-0 pl-[52px] sm:pl-0">
              <BotaoCopiar texto={() => textoParaCopiar(o.titulo, e, numero)} testId={`copiar-${o.id}`} />
              {RELE_MESMO_JOGO.has(o.id) && (
                <button type="button" aria-label={`Ler ${o.titulo} de novo, com o mesmo jogo`} data-testid={`reler-${o.id}`} onClick={() => void ler(o.id, null, e.oraculo)} disabled={e.status === 'carregando'}
                  className="inline-flex items-center gap-1 rounded-full border border-[#d4a937]/50 px-2.5 py-1 text-[11px] font-bold text-[#f5d67a] cursor-pointer disabled:opacity-50">
                  <RefreshCw className="w-3.5 h-3.5" /> Ler de novo
                </button>
              )}
              <button type="button" aria-label={`Ler ${o.titulo} de novo`} onClick={() => void ler(o.id, o.id === 'compatibilidade' ? outra : undefined)} disabled={e.status === 'carregando'}
                className="inline-flex items-center gap-1 rounded-full border border-[#d4a937]/50 px-2.5 py-1 text-[11px] font-bold text-[#f5d67a] cursor-pointer disabled:opacity-50">
                <RefreshCw className="w-3.5 h-3.5" /> {SORTEIAM.has(o.id) ? 'Jogar de novo' : 'Ler de novo'}
              </button>
            </div>
          )}
        </header>

        {o.id === 'compatibilidade' && !outra && !e?.oraculo && (
          <div className="space-y-2">
            <p className="text-sm text-slate-300">Com quem {primeiro} quer comparar? Digite os dados da outra pessoa.</p>
            <FormOutra onSubmit={(d) => { setOutra(d); void ler('compatibilidade', d); }} />
          </div>
        )}

        {e?.oraculo?.jogo && <div className="mb-3"><JogoVisual jogo={e.oraculo.jogo} /></div>}

        {e?.oraculo && e.oraculo.jogo?.tipo !== 'cartas' && e.oraculo.fatos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
            {e.oraculo.fatos.map((f) => (
              <div key={f.rotulo} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">{f.rotulo}</p>
                <p className="text-sm font-bold text-slate-100">{f.valor}</p>
                {f.detalhe && <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{f.detalhe}</p>}
              </div>
            ))}
          </div>
        )}

        {e?.status === 'carregando' && (
          <p className="flex items-center gap-2 text-sm text-[#f5d67a]" data-testid={`lendo-${o.id}`}><Loader2 className="w-4 h-4 animate-spin" /> O Cigano está lendo {o.titulo.toLowerCase()}…</p>
        )}
        {e?.status === 'pronto' && e.leitura && <div className="text-[15px] leading-relaxed text-slate-100"><TextoComRotulos texto={e.leitura} />{e.livro ? <PaginasDoLivro livro={e.livro} /> : <p className="mt-2 text-[11px] text-slate-400">Leitura antiga, de antes do livro. Toque em {SORTEIAM.has(o.id) ? '"Jogar de novo"' : '"Ler de novo"'} para ler pelo livro.</p>}</div>}
        {e?.status === 'erro' && (
          <p className="text-sm text-pink-300">{e.erro || 'A leitura não veio agora.'} <button type="button" className="underline cursor-pointer" onClick={() => void ler(o.id, o.id === 'compatibilidade' ? outra : undefined, RELE_MESMO_JOGO.has(o.id) ? e.oraculo : undefined)}>Tentar de novo</button></p>
        )}
        {o.id === 'compatibilidade' && e?.oraculo && (
          <button type="button" className="mt-3 text-xs text-slate-400 underline cursor-pointer" onClick={() => { setOutra(null); setEstados((s) => { const n = { ...s }; delete n.compatibilidade; return n; }); }}>Comparar com outra pessoa</button>
        )}
      </article>
    );
  };

  const BotaoCopiarTudo = ({ id }: { id: string }) => (
    <BotaoCopiar texto={copiarTudo} rotulo={tudoPronto ? 'Copiar consulta completa' : 'Copiar o que já saiu'} testId={id} />
  );

  return (
    <section data-testid="sete-oraculos" className="space-y-4">
      <div className="rounded-2xl border border-[#d4a937]/50 bg-black/60 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#d4a937]">Consulta dos 7 oráculos</p>
            <p className="text-xl font-black text-slate-100">{dados.fullName}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <BotaoCopiarTudo id="copiar-sete" />
            {onNova && (
              <button type="button" onClick={onNova} data-testid="sete-nova-consulta"
                className="inline-flex items-center gap-1 rounded-full bg-[#d4a937] px-3 py-1 text-[11px] font-black text-black cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Nova consulta
              </button>
            )}
            <button type="button" onClick={jogarTudo}
              className="inline-flex items-center gap-1 rounded-full border border-[#d4a937]/50 px-2.5 py-1 text-[11px] font-bold text-[#f5d67a] cursor-pointer hover:bg-[#d4a937]/10">
              <RefreshCw className="w-3.5 h-3.5" /> Jogar tudo de novo
            </button>
          </div>
        </div>
        <Ficha dados={dados} estados={estados} />
        {!tudoPronto && <p className="mt-3 text-xs text-slate-400">Os oráculos estão sendo lidos. Quando todos terminarem, a mensagem final do Cigano aparece no fim e a consulta completa fica pronta para copiar.</p>}
      </div>
      {SETE.map((o, i) => blocoDoOraculo(o, i + 1))}

      <section data-testid="mais-oraculos" className="rounded-2xl border border-[#d4a937]/35 bg-black/60 p-4 sm:p-5">
        <h2 className="text-base sm:text-lg font-black text-[#f5d67a]">Mais oráculos</h2>
        <p className="mt-1 text-sm text-slate-300">Toque para jogar para {primeiro}. A pergunta é opcional.</p>
        <input value={pergunta} onChange={(ev) => setPergunta(ev.target.value)} maxLength={400} aria-label="Pergunta para os oráculos (opcional)" placeholder="Pergunta da pessoa (opcional)" data-testid="pergunta-oraculo"
          className="mt-3 w-full h-11 rounded-xl bg-black/60 border border-[#d4a937]/40 px-3 text-sm text-slate-100 placeholder:text-slate-500" />
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {NOVOS_ORACULOS.map((o) => (
            <button key={o.id} type="button" data-testid={`jogar-${o.id}`} disabled={estados[o.id]?.status === 'carregando'}
              onClick={() => { void ler(o.id); window.setTimeout(() => document.querySelector(`[data-testid="oraculo-${o.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); }}
              className="flex min-h-[56px] items-center gap-3 rounded-xl border border-[#d4a937]/40 bg-white/[0.03] px-3 py-2 text-left cursor-pointer hover:border-[#d4a937] disabled:opacity-50">
              <span className="text-xl font-black text-[#f5d67a] w-6 text-center shrink-0">{o.simbolo}{'\uFE0E'}</span>
              <span className="min-w-0"><span className="block text-sm font-bold text-slate-100">{o.titulo}</span><span className="block text-[11px] leading-snug text-slate-400">{o.subtitulo}</span></span>
            </button>
          ))}
        </div>
      </section>

      {NOVOS_ORACULOS.filter((o) => estados[o.id]).map((o) => blocoDoOraculo(o))}

      <article data-testid="mensagem-final" className="rounded-2xl border-2 border-[#d4a937]/70 bg-gradient-to-b from-[#1c1206]/95 to-black/90 p-4 sm:p-5 shadow-[0_0_50px_-15px_rgba(245,214,122,0.8)]">
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <span className="grid place-items-center h-10 w-10 rounded-full border border-[#d4a937] text-[#f5d67a] text-lg font-black shrink-0">✶{'\uFE0E'}</span>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#f5d67a]">Mensagem final do Cigano</h2>
              <p className="text-xs text-slate-400">Os oráculos numa só história, para {primeiro}</p>
            </div>
          </div>
          {final.status === 'pronto' && (
            <button type="button" onClick={() => { pedidoFinal.current = chaveDe(dados); void lerFinal(estados); }}
              className="self-start inline-flex items-center gap-1 rounded-full border border-[#d4a937]/50 px-2.5 py-1 text-[11px] font-bold text-[#f5d67a] cursor-pointer">
              <RefreshCw className="w-3.5 h-3.5" /> Escrever de novo
            </button>
          )}
        </header>
        {final.status === 'carregando' && (
          <p className="flex items-center gap-2 text-sm text-[#f5d67a]">{seisProntos ? <><Loader2 className="w-4 h-4 animate-spin" /> O Cigano está unindo os oráculos…</> : 'Aparece aqui quando os oráculos terminarem.'}</p>
        )}
        {final.status === 'pronto' && final.leitura && <div className="text-[15px] leading-relaxed text-slate-100"><TextoComRotulos texto={final.leitura} /></div>}
        {final.status === 'erro' && (
          <p className="text-sm text-pink-300">{final.erro || 'A mensagem não veio agora.'} <button type="button" className="underline cursor-pointer" onClick={() => void lerFinal(estados)}>Tentar de novo</button></p>
        )}
      </article>

      <div className="flex justify-center pb-2"><BotaoCopiarTudo id="copiar-sete-fim" /></div>
    </section>
  );
}
