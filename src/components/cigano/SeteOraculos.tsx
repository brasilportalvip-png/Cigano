/**
 * Os 7 oráculos do Cigano, abertos um embaixo do outro. Os dados da pessoa são digitados uma vez
 * e os 6 oráculos da pessoa saem juntos; a compatibilidade pede os dados da outra pessoa.
 * Cada bloco mostra o jogo (cartas, búzios, opelê), os dados calculados e a leitura profunda.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { cigano, type DadosNatais, type JogoOraculo, type OraculoPublico } from '../../cigano/client/api.js';
import { BotaoCopiar, TextoComRotulos } from './Mesa.js';

export const SETE = [
  { id: 'tarot', titulo: 'Tarô de Thoth', subtitulo: 'Sete cartas abertas agora para a vida da pessoa', simbolo: '✦' },
  { id: 'astrologia', titulo: 'Astrologia', subtitulo: 'O céu do dia do nascimento: Sol, Lua e planetas', simbolo: '☉' },
  { id: 'numerologia', titulo: 'Numerologia', subtitulo: 'Os números do nome e da data', simbolo: '#' },
  { id: 'cabala', titulo: 'Cabala', subtitulo: 'O anjo guardião e a esfera da Árvore da Vida', simbolo: '✡' },
  { id: 'odu', titulo: 'Odù de Ifá', subtitulo: 'Odù de nascimento e opelê lançado agora (256 caminhos)', simbolo: '◈' },
  { id: 'buzios', titulo: 'Búzios', subtitulo: '16 búzios jogados agora', simbolo: '◉' },
  { id: 'compatibilidade', titulo: 'Compatibilidade', subtitulo: 'Os dois mapas lado a lado', simbolo: '♥' },
] as const;

type Estado = { status: 'carregando' | 'pronto' | 'erro'; oraculo?: OraculoPublico; leitura?: string | null; erro?: string };

const chaveDe = (d: DadosNatais) => `cigano7:${d.fullName}|${d.birthDate}|${d.birthTime || ''}`;

function guardado(d: DadosNatais): Record<string, Estado> {
  try {
    const raw = localStorage.getItem(chaveDe(d));
    const v = raw ? JSON.parse(raw) : null;
    return v && Date.now() - v.em < 7 * 86_400_000 ? v.estados : {};
  } catch {
    return {};
  }
}

function guardar(d: DadosNatais, estados: Record<string, Estado>) {
  try {
    const prontos = Object.fromEntries(Object.entries(estados).filter(([, e]) => e.status === 'pronto' && e.leitura));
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
  return (
    <div className="flex flex-wrap gap-6 items-start" data-testid="jogo-opele">
      <div className="text-center">
        <p className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">Opelê de agora</p>
        <Marcas marcas={jogo.jogo.marcas} />
        <p className="mt-2 text-sm font-bold text-[#f5d67a]">{jogo.jogo.nome}</p>
        <p className="text-[10px] text-slate-500">caminho {jogo.jogo.numero} de 256</p>
      </div>
      <div className="text-center">
        <p className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">Odù de nascimento</p>
        <Marcas marcas={jogo.nascimento.marcas} />
        <p className="mt-2 text-sm font-bold text-[#f5d67a]">{jogo.nascimento.nome}</p>
        <p className="text-[10px] text-slate-500 max-w-[180px]">pela data: {jogo.nascimento.conta}</p>
      </div>
    </div>
  );
}

function textoParaCopiar(titulo: string, nome: string, e?: Estado): string {
  if (!e?.oraculo) return '';
  return [`✦ ${titulo.toUpperCase()} — ${nome}`, ...e.oraculo.fatos.map((f) => `${f.rotulo}: ${f.valor}`), '', e.leitura || ''].join('\n').trim();
}

function FormOutra({ onSubmit }: { onSubmit: (d: DadosNatais) => void }) {
  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const inp = 'w-full h-11 rounded-xl bg-black/60 border border-[#d4a937]/40 px-3 text-sm text-slate-100';
  return (
    <form data-testid="form-compatibilidade" className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]"
      onSubmit={(e) => { e.preventDefault(); if (fullName.trim().length >= 2 && birthDate) onSubmit({ fullName: fullName.trim(), birthDate, birthTime: birthTime || null }); }}>
      <input className={inp} placeholder="Nome completo da outra pessoa" value={fullName} onChange={(e) => setFullName(e.target.value)} aria-label="Nome da outra pessoa" />
      <input className={inp} type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} aria-label="Data de nascimento da outra pessoa" />
      <input className={inp} type="time" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} aria-label="Hora (se souber)" />
      <button type="submit" className="h-11 px-4 rounded-xl bg-[#d4a937] text-black font-black text-sm cursor-pointer">Comparar</button>
    </form>
  );
}

export function SeteOraculos({ dados }: { dados: DadosNatais }) {
  const [estados, setEstados] = useState<Record<string, Estado>>(() => guardado(dados));
  const [outra, setOutra] = useState<DadosNatais | null>(null);
  const atual = useRef(dados);
  atual.current = dados;

  const ler = useCallback(async (id: string, outraPessoa?: DadosNatais | null) => {
    const alvo = atual.current;
    setEstados((s) => ({ ...s, [id]: { status: 'carregando', oraculo: s[id]?.oraculo } }));
    try {
      const r = await cigano.oraculo(id, alvo, outraPessoa);
      if (atual.current !== alvo) return;
      setEstados((s) => {
        const novo = { ...s, [id]: { status: r.leitura ? 'pronto' : 'erro', oraculo: r.oraculo, leitura: r.leitura, erro: r.erro } as Estado };
        guardar(alvo, novo);
        return novo;
      });
    } catch (e: any) {
      if (atual.current !== alvo) return;
      setEstados((s) => ({ ...s, [id]: { status: 'erro', oraculo: s[id]?.oraculo, erro: e?.message || 'Não deu agora.' } }));
    }
  }, []);

  useEffect(() => {
    const salvos = guardado(dados);
    setEstados(salvos);
    setOutra(null);
    for (const o of SETE) if (o.id !== 'compatibilidade' && !salvos[o.id]) void ler(o.id);
  }, [dados.fullName, dados.birthDate, dados.birthTime, ler]);

  const primeiro = dados.fullName.split(' ')[0];
  const consultaInteira = () => SETE.map((o) => textoParaCopiar(o.titulo, dados.fullName, estados[o.id])).filter(Boolean).join('\n\n— — —\n\n');

  return (
    <section data-testid="sete-oraculos" className="space-y-4">
      <div className="rounded-2xl border border-[#d4a937]/40 bg-black/50 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#d4a937]">Os 7 oráculos</p>
          <p className="text-lg font-black text-slate-100">{dados.fullName}</p>
          <p className="text-xs text-slate-400">{dados.birthDate.split('-').reverse().join('/')}{dados.birthTime ? ` às ${dados.birthTime}` : ' · hora não informada'}</p>
        </div>
        <div className="flex gap-2">
          <BotaoCopiar texto={consultaInteira} rotulo="Copiar tudo" testId="copiar-sete" />
          <button type="button" onClick={() => { for (const o of SETE) if (o.id !== 'compatibilidade') void ler(o.id); if (outra) void ler('compatibilidade', outra); }}
            className="inline-flex items-center gap-1 rounded-full border border-[#d4a937]/50 px-2.5 py-1 text-[11px] font-bold text-[#f5d67a] cursor-pointer hover:bg-[#d4a937]/10">
            <RefreshCw className="w-3.5 h-3.5" /> Jogar tudo de novo
          </button>
        </div>
      </div>

      {SETE.map((o, i) => {
        const e = estados[o.id];
        return (
          <article key={o.id} data-testid={`oraculo-${o.id}`} className="rounded-2xl border border-[#d4a937]/35 bg-gradient-to-b from-[#140c08]/90 to-black/80 p-4 sm:p-5 shadow-[0_0_40px_-18px_rgba(245,214,122,0.6)]">
            <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <span className="grid place-items-center h-10 w-10 rounded-full border border-[#d4a937]/60 text-[#f5d67a] text-lg font-black shrink-0">{o.simbolo}{'\uFE0E'}</span>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-[#f5d67a]">{i + 1}. {o.titulo}</h2>
                  <p className="text-xs text-slate-400">{o.subtitulo}</p>
                </div>
              </div>
              {e?.oraculo && (
                <div className="flex gap-1.5 shrink-0 pl-[52px] sm:pl-0">
                  <BotaoCopiar texto={() => textoParaCopiar(o.titulo, dados.fullName, e)} testId={`copiar-${o.id}`} />
                  <button type="button" aria-label={`Ler ${o.titulo} de novo`} onClick={() => void ler(o.id, o.id === 'compatibilidade' ? outra : undefined)} disabled={e.status === 'carregando'}
                    className="inline-flex items-center gap-1 rounded-full border border-[#d4a937]/50 px-2.5 py-1 text-[11px] font-bold text-[#f5d67a] cursor-pointer disabled:opacity-50">
                    <RefreshCw className="w-3.5 h-3.5" /> {o.id === 'buzios' || o.id === 'odu' || o.id === 'tarot' ? 'Jogar de novo' : 'Ler de novo'}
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

            {e?.oraculo && e.oraculo.jogo?.tipo !== 'cartas' && (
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
            {e?.status === 'pronto' && e.leitura && <div className="text-[15px] leading-relaxed text-slate-100"><TextoComRotulos texto={e.leitura} /></div>}
            {e?.status === 'erro' && (
              <p className="text-sm text-pink-300">{e.erro || 'A leitura não veio agora.'} <button type="button" className="underline cursor-pointer" onClick={() => void ler(o.id, o.id === 'compatibilidade' ? outra : undefined)}>Tentar de novo</button></p>
            )}
            {o.id === 'compatibilidade' && e?.oraculo && (
              <button type="button" className="mt-3 text-xs text-slate-400 underline cursor-pointer" onClick={() => { setOutra(null); setEstados((s) => { const n = { ...s }; delete n.compatibilidade; return n; }); }}>Comparar com outra pessoa</button>
            )}
          </article>
        );
      })}
    </section>
  );
}
