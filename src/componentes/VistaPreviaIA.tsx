import { useEffect, useRef, useState } from 'react';
import { ShieldCheckIcon, XIcon } from 'lucide-react';
import type { VistaPrevia } from '../api/ia';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/componentes/ui/dialog';
import { ErrorBanner } from './ErrorBanner';

const botonPrincipal =
  'rounded-sharp bg-gradient-to-br from-silver via-silver-deep to-silver text-structural-black font-bold text-xs hover:brightness-110 focus-visible:ring-2 focus-visible:ring-silver';
const botonFantasma = 'rounded-sharp border border-line text-text-gray-light hover:text-white';
const MAX_OCULTAR = 20;

/** Muestra el texto con los marcadores ([PERSONA_1]…) resaltados, para ver qué se reemplazó. */
function TextoConMarcadores({ texto }: { texto: string }) {
  const partes = texto.split(/(\[[A-Z]+_\d+\])/g);
  return (
    <>
      {partes.map((p, i) =>
        /^\[[A-Z]+_\d+\]$/.test(p) ? (
          <span key={i} className="rounded-sm bg-silver/20 px-0.5 text-silver">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </>
  );
}

/**
 * Paso previo a cada envío a la IA: muestra el texto EXACTO que saldría (ya anonimizado), cuántos datos se reemplazaron
 * y los nombres que podrían haber quedado sin ocultar, y deja sumar a mano lo que falte antes de confirmar. Nada sale
 * hasta que el abogado confirma. Ver CLAUDE.md del backend, "Inteligencia artificial".
 */
export function VistaPreviaIA({
  titulo,
  cargar,
  alConfirmar,
  alCerrar,
  enviando = false,
}: {
  titulo: string;
  cargar: (ocultar: string[]) => Promise<VistaPrevia>;
  alConfirmar: (ocultar: string[]) => void;
  alCerrar: () => void;
  enviando?: boolean;
}) {
  const [ocultar, setOcultar] = useState<string[]>([]);
  const [vista, setVista] = useState<VistaPrevia | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [otro, setOtro] = useState('');
  const [reviso, setReviso] = useState(false);
  const cargarRef = useRef(cargar);
  cargarRef.current = cargar;

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError(null);
    cargarRef
      .current(ocultar)
      .then((v) => {
        if (vigente) setVista(v);
      })
      .catch((e: unknown) => {
        if (vigente) setError(e instanceof Error ? e.message : 'No se pudo preparar la vista previa.');
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [ocultar]);

  function sumar(nombre: string) {
    const limpio = nombre.trim();
    if (limpio.length < 3 || ocultar.length >= MAX_OCULTAR) return;
    if (ocultar.some((o) => o.toLowerCase() === limpio.toLowerCase())) return;
    setReviso(false);
    setOcultar([...ocultar, limpio]);
  }

  function quitar(nombre: string) {
    setReviso(false);
    setOcultar(ocultar.filter((o) => o !== nombre));
  }

  const posibles = vista?.posibles_nombres ?? [];
  const puedeEnviar = vista !== null && !cargando && !enviando && (posibles.length === 0 || reviso);

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !enviando && alCerrar()}>
      <DialogContent className="vidrio max-h-[90vh] overflow-y-auto border-white/10 bg-graphite/90 sm:max-w-3xl">
        <DialogHeader>
          <p className="eyebrow flex items-center gap-1.5">
            <ShieldCheckIcon className="size-3.5" aria-hidden />
            Antes de enviar
          </p>
          <DialogTitle className="text-xl font-black text-white">{titulo}</DialogTitle>
          <p className="text-[13px] leading-relaxed text-silver-deep">
            Este es el texto exacto que saldría hacia la inteligencia artificial. Los datos entre corchetes, como{' '}
            <span className="rounded-sm bg-silver/20 px-0.5 text-silver">[PERSONA_1]</span>, son nombres y datos que se reemplazaron.
            Revisalo: si ves un nombre sin ocultar, sumalo abajo y se reemplaza en todo el texto. Nada se envía hasta que confirmes.
          </p>
        </DialogHeader>

        {error && <ErrorBanner message={error} />}

        {vista && (
          <>
            <div
              className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-sharp border border-line bg-structural-black/60 p-3 text-[13px] leading-relaxed text-silver"
              tabIndex={0}
              aria-label="Texto que se enviaría a la inteligencia artificial"
            >
              <TextoConMarcadores texto={vista.enviado} />
            </div>
            <p className="text-xs text-text-gray-light" aria-live="polite">
              {cargando ? 'Actualizando…' : `${vista.anonimizados} ${vista.anonimizados === 1 ? 'dato reemplazado' : 'datos reemplazados'} · ${vista.caracteres.toLocaleString('es-AR')} caracteres (unos ${vista.tokens_aproximados.toLocaleString('es-AR')} tokens).`}
            </p>

            {posibles.length > 0 && (
              <div className="rounded-sharp border border-warning p-3" role="alert">
                <p className="text-sm font-bold text-warning">Podrían ser nombres sin ocultar</p>
                <p className="mt-0.5 text-xs text-text-gray-light">
                  Es una detección automática: puede marcar de más y no ve todo. Tocá los que sean personas para ocultarlos.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {posibles.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => sumar(p)}
                      disabled={cargando || ocultar.length >= MAX_OCULTAR}
                      className="rounded-sharp border border-warning px-2 py-1 text-xs text-white hover:bg-warning/10 focus-visible:ring-2 focus-visible:ring-silver disabled:opacity-50"
                    >
                      Ocultar “{p}”
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                sumar(otro);
                setOtro('');
              }}
            >
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-text-gray-light">
                Ocultar otro nombre
                <Input
                  className="rounded-sharp bg-graphite border-line focus-visible:ring-silver"
                  value={otro}
                  onChange={(e) => setOtro(e.target.value)}
                  placeholder="Nombre y apellido tal como aparece en el texto"
                  maxLength={100}
                />
              </label>
              <Button type="submit" variant="ghost" size="sm" className={botonFantasma} disabled={cargando || otro.trim().length < 3}>
                Ocultar
              </Button>
            </form>

            {ocultar.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Nombres que pediste ocultar">
                {ocultar.map((o) => (
                  <li key={o} className="flex items-center gap-1 rounded-sharp border border-line px-2 py-1 text-xs text-silver">
                    {o}
                    <button type="button" onClick={() => quitar(o)} aria-label={`Dejar de ocultar ${o}`} className="text-text-gray-light hover:text-white">
                      <XIcon className="size-3" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {posibles.length > 0 && (
              <label className="flex items-start gap-2 text-xs text-silver">
                <input type="checkbox" className="mt-0.5" checked={reviso} onChange={(e) => setReviso(e.target.checked)} />
                Revisé el texto: los nombres marcados no son personas o acepto que se envíen tal cual.
              </label>
            )}
          </>
        )}

        {cargando && !vista && <p className="text-sm text-text-gray-light">Preparando la vista previa…</p>}

        <DialogFooter>
          <Button type="button" className={`${botonPrincipal} h-9 px-4`} disabled={!puedeEnviar} onClick={() => alConfirmar(ocultar)}>
            {enviando ? 'Enviando…' : 'Enviar a la IA'}
          </Button>
          <Button type="button" variant="ghost" className={`${botonFantasma} h-9 px-4`} onClick={alCerrar} disabled={enviando}>
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
