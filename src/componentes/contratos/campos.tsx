import { useEffect, useId, useState, type ReactNode } from 'react';
import { Input } from '@/componentes/ui/input';
import { Textarea } from '@/componentes/ui/textarea';
import type { Moneda } from '../../api/contratos';
import { aCentavos, aTexto, bpAPorcentaje, porcentajeABp } from '../../lib/contratos';

const SIGNO: Record<Moneda, string> = { ARS: '$', USD: 'US$', JUS: 'Jus' };
export const campoClases = 'rounded-sharp bg-graphite border-line focus-visible:ring-silver';
const etiquetaClases = 'text-xs text-text-gray-light';
export const botonSecundario = 'rounded-sharp border border-line text-text-gray-light hover:text-white';
export const botonPrincipal =
  'rounded-sharp bg-gradient-to-br from-silver via-silver-deep to-silver text-structural-black font-bold uppercase tracking-[0.08em] text-xs hover:brightness-110 focus-visible:ring-2 focus-visible:ring-silver';

export function Seccion({ titulo, descripcion, children, derecha }: { titulo: string; descripcion?: string; children: ReactNode; derecha?: ReactNode }) {
  return (
    <section className="superficie p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="eyebrow text-silver">{titulo}</h2>
          {descripcion && <p className="mt-1 max-w-xl text-xs leading-relaxed text-text-gray-light">{descripcion}</p>}
        </div>
        {derecha}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

export function Campo({ etiqueta, children, ayuda, className = '' }: { etiqueta: string; children: (id: string) => ReactNode; ayuda?: string; className?: string }) {
  const id = useId();
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label htmlFor={id} className={etiquetaClases}>
        {etiqueta}
      </label>
      {children(id)}
      {ayuda && <p className="text-[11px] leading-snug text-text-gray-light">{ayuda}</p>}
    </div>
  );
}

export function Texto({ etiqueta, valor, onCambio, ayuda, placeholder, className, tipo = 'text', lista }: { etiqueta: string; valor: string; onCambio: (v: string) => void; ayuda?: string; placeholder?: string; className?: string; tipo?: string; lista?: string }) {
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda} className={className}>
      {(id) => <Input id={id} type={tipo} list={lista} className={campoClases} value={valor} placeholder={placeholder} onChange={(e) => onCambio(e.target.value)} />}
    </Campo>
  );
}

export function AreaTexto({ etiqueta, valor, onCambio, ayuda, placeholder, filas = 3 }: { etiqueta: string; valor: string; onCambio: (v: string) => void; ayuda?: string; placeholder?: string; filas?: number }) {
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda}>
      {(id) => <Textarea id={id} rows={filas} className={`${campoClases} min-h-16`} value={valor} placeholder={placeholder} onChange={(e) => onCambio(e.target.value)} maxLength={4000} />}
    </Campo>
  );
}

export function Elegir<T extends string>({ etiqueta, valor, onCambio, opciones, ayuda, className }: { etiqueta: string; valor: T; onCambio: (v: T) => void; opciones: { valor: T; texto: string }[]; ayuda?: string; className?: string }) {
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda} className={className}>
      {(id) => (
        <select id={id} className={`${campoClases} h-9 w-full border px-2 text-sm text-white`} value={valor} onChange={(e) => onCambio(e.target.value as T)}>
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );
}

/** Monto en pesos: se escribe como "1.500.000,50"; guarda centavos. Mantiene lo que se tipea aunque todavía no sea un número. */
export function Monto({ etiqueta, centavos, onCambio, ayuda, className, moneda = 'ARS' }: { etiqueta: string; moneda?: Moneda; centavos: number | null; onCambio: (c: number) => void; ayuda?: string; className?: string }) {
  const [texto, setTexto] = useState(aTexto(centavos));
  useEffect(() => {
    // Si el valor cambia desde afuera (cuotas repartidas, otro contrato), se refleja.
    if ((aCentavos(texto) ?? 0) !== (centavos ?? 0)) setTexto(aTexto(centavos));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centavos]);
  return (
    <Campo etiqueta={`${etiqueta} (${SIGNO[moneda]})`} ayuda={ayuda} className={className}>
      {(id) => (
        <Input
          id={id}
          inputMode="decimal"
          className={`${campoClases} tabular-nums`}
          value={texto}
          placeholder="0,00"
          onChange={(e) => {
            setTexto(e.target.value);
            onCambio(aCentavos(e.target.value) ?? 0);
          }}
        />
      )}
    </Campo>
  );
}

export function Porcentaje({ etiqueta, bp, onCambio, ayuda, className }: { etiqueta: string; bp: number | null; onCambio: (bp: number) => void; ayuda?: string; className?: string }) {
  const [texto, setTexto] = useState(bpAPorcentaje(bp));
  useEffect(() => {
    if ((porcentajeABp(texto) ?? 0) !== (bp ?? 0)) setTexto(bpAPorcentaje(bp));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bp]);
  return (
    <Campo etiqueta={`${etiqueta} (%)`} ayuda={ayuda} className={className}>
      {(id) => (
        <Input
          id={id}
          inputMode="decimal"
          className={`${campoClases} tabular-nums`}
          value={texto}
          placeholder="0"
          onChange={(e) => {
            setTexto(e.target.value);
            onCambio(porcentajeABp(e.target.value) ?? 0);
          }}
        />
      )}
    </Campo>
  );
}

export function Casilla({ valor, onCambio, children, ayuda }: { valor: boolean; onCambio: (v: boolean) => void; children: ReactNode; ayuda?: string }) {
  const id = useId();
  return (
    <div className="flex items-start gap-2">
      <input id={id} type="checkbox" className="mt-1" checked={valor} onChange={(e) => onCambio(e.target.checked)} />
      <label htmlFor={id} className="text-sm leading-snug text-silver">
        {children}
        {ayuda && <span className="mt-0.5 block text-[11px] leading-snug text-text-gray-light">{ayuda}</span>}
      </label>
    </div>
  );
}
