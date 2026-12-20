/**
 * Campo opcional "Cidade de nascimento" com sugestões das 5.570 cidades do Brasil.
 * A lista só é carregada quando a pessoa começa a digitar (não pesa na abertura do app).
 */
import { useEffect, useId, useState } from 'react';

type Sugerir = (texto: string, limite?: number) => string[];
let carregando: Promise<Sugerir> | null = null;
const carregar = () => (carregando ||= import('../../oraculos/lugar.js').then((m) => m.sugerirCidades));

export function CampoCidade({ valor, onChange, className, testId }: { valor: string; onChange: (v: string) => void; className: string; testId?: string }) {
  const [opcoes, setOpcoes] = useState<string[]>([]);
  const lista = useId();
  useEffect(() => {
    let vivo = true;
    if (valor.trim().length < 2) { setOpcoes([]); return; }
    void carregar().then((sugerir) => { if (vivo) setOpcoes(sugerir(valor, 12)); });
    return () => { vivo = false; };
  }, [valor]);
  return (
    <>
      <input className={className} list={lista} placeholder="Cidade de nascimento (opcional)" value={valor}
        onChange={(e) => onChange(e.target.value)} data-testid={testId} autoComplete="off" aria-label="Cidade de nascimento (opcional)" />
      <datalist id={lista}>{opcoes.map((o) => <option key={o} value={o} />)}</datalist>
    </>
  );
}
