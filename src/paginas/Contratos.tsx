import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronDownIcon, PlusIcon } from 'lucide-react';
import { api, type ContratoResumen, type Etiqueta, type InfoTipo, type ResumenTableros } from '../api/contratos';
import { ETIQUETA_TEXTO, TABLEROS, importe, pesos } from '../lib/contratos';
import { EmptyState } from '../componentes/EmptyState';
import { ErrorBanner } from '../componentes/ErrorBanner';
import { ListSkeleton } from '../componentes/ListSkeleton';
import { FilaLista } from '../componentes/FilaLista';
import { EstadoBadge } from '../componentes/EstadoBadge';
import { CampoBusqueda } from '../componentes/BarraFiltros';
import { fechaLarga } from '../lib/fechas';

const COLORES: Record<string, 'success' | 'warning' | 'neutral'> = {
  Vigente: 'neutral', Borrador: 'neutral', Cerrado: 'neutral', Cobrado: 'success', 'A cobrar': 'neutral', 'Para intimar': 'warning', 'En ejecución': 'warning', 'Espera resultado': 'neutral',
};

/**
 * Contratos de honorarios: tablero de cobranza (vigentes, a cobrar, para intimar, en ejecución, cobrados, cerrados) y
 * lista. "Alta de contrato" despliega los tipos; el formulario se abre con el tipo elegido.
 */
export function Contratos() {
  const [contratos, setContratos] = useState<ContratoResumen[]>([]);
  const [resumen, setResumen] = useState<ResumenTableros | null>(null);
  const [tipos, setTipos] = useState<InfoTipo[]>([]);
  const [tablero, setTablero] = useState<Etiqueta | 'todos'>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [lista, r, t] = await Promise.all([api.listar('todos'), api.resumen(), api.tipos()]);
      setContratos(lista);
      setResumen(r);
      setTipos(t);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los contratos.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return contratos
      .filter((c) => tablero === 'todos' || c.etiquetas.includes(tablero))
      .filter((c) => q === '' || `${c.numero} ${c.titulo} ${c.clientes.join(' ')} ${c.causas.join(' ')}`.toLowerCase().includes(q));
  }, [contratos, tablero, busqueda]);

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <p className="eyebrow">Estudio</p>
          <h1 className="mt-1.5 text-[28px] font-black leading-tight text-white sm:text-[32px]">Contratos</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-silver-deep">Convenios de honorarios y pactos de cuota litis conforme a la Ley 14.967, con el control de cobranza de cada uno.</p>
        </div>
        <MenuAlta tipos={tipos} />
      </div>

      {error && <ErrorBanner message={error} />}

      {resumen && contratos.length > 0 && (
        <>
          <ul className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Tableros de contratos">
            {TABLEROS.map((t) => {
              const dato = resumen[t.clave];
              const activo = tablero === t.clave;
              const monto = t.clave === 'vigente' || t.clave === 'cerrado' ? null : dato.monto;
              return (
                <li key={t.clave}>
                  <button
                    type="button"
                    aria-pressed={activo}
                    onClick={() => setTablero(activo ? 'todos' : t.clave)}
                    className={`superficie w-full p-5 text-left transition-colors hover:border-silver-deep focus-visible:ring-2 focus-visible:ring-silver ${activo ? 'border-silver bg-graphite-raised' : ''} ${t.tono === 'alerta' && dato.cantidad > 0 ? 'border-l-2 border-l-warning' : ''}`}
                  >
                    <span className="eyebrow block">{t.titulo}</span>
                    <span className={`mt-2 block text-[26px] font-light leading-none tabular-nums ${t.tono === 'alerta' && dato.cantidad > 0 ? 'text-warning' : t.tono === 'ok' ? 'text-success' : 'text-white'}`}>{dato.cantidad}</span>
                    <span className="mt-2 block text-xs text-text-gray-light">
                      {monto !== null ? `${[pesos(monto), ...(['USD', 'JUS'] as const).flatMap((m) => (dato.otras[m] ? [importe(dato.otras[m], m)] : []))].join(' + ')} · ` : ''}
                      {t.detalle}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mb-5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-gray-light">
            <button type="button" className="underline-offset-2 hover:text-white hover:underline" onClick={() => setTablero(tablero === 'borrador' ? 'todos' : 'borrador')}>
              {resumen.borrador.cantidad} {resumen.borrador.cantidad === 1 ? 'borrador' : 'borradores'}
            </button>
            <button type="button" className="underline-offset-2 hover:text-white hover:underline" onClick={() => setTablero(tablero === 'pendiente_resultado' ? 'todos' : 'pendiente_resultado')}>
              {resumen.pendiente_resultado.cantidad} esperando el resultado del juicio (cuota litis)
            </button>
            {tablero !== 'todos' && (
              <button type="button" className="text-silver underline-offset-2 hover:underline" onClick={() => setTablero('todos')}>
                Ver todos
              </button>
            )}
          </p>
          <div className="mb-5">
            <CampoBusqueda valor={busqueda} onCambio={setBusqueda} placeholder="Número, cliente o carátula" etiqueta="Buscar un contrato" />
          </div>
        </>
      )}

      {cargando ? (
        <ListSkeleton rows={5} />
      ) : contratos.length === 0 ? (
        <EmptyState message='Todavía no hay contratos. Usá "Alta de contrato" para crear el primero: elegís el tipo y completás los datos; el sistema controla que sea válido según la Ley 14.967 y genera el Word listo para firmar.' />
      ) : visibles.length === 0 ? (
        <EmptyState message="Ningún contrato coincide con el tablero o la búsqueda." />
      ) : (
        <div className="flex flex-col gap-2">
          {visibles.map((c) => (
            <FilaContrato key={c.id} c={c} />
          ))}
        </div>
      )}
    </div>
  );
}

function FilaContrato({ c }: { c: ContratoResumen }) {
  const alerta = c.etiquetas.includes('para_intimar') || c.etiquetas.includes('en_ejecucion');
  const marcas = c.etiquetas.filter((e) => e === 'para_intimar' || e === 'en_ejecucion' || e === 'cobrado' || e === 'pendiente_resultado');
  const porcentaje = c.modalidad === 'porcentaje' && c.porcentaje_bp !== null ? `${String(c.porcentaje_bp / 100).replace('.', ',')} % del resultado` : null;
  return (
    <FilaLista
      to={`/contratos/${c.id}`}
      resaltada={alerta}
      accionesVisibles
      inicio={<span className="w-20 shrink-0 text-[13px] font-bold tabular-nums text-silver">{c.numero}</span>}
      lateral={
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex flex-wrap justify-end gap-1.5">
            <EstadoBadge estado={ETIQUETA_TEXTO[c.estado]} colorMap={COLORES} />
            {marcas.map((m) => (
              <EstadoBadge key={m} estado={ETIQUETA_TEXTO[m]} colorMap={COLORES} />
            ))}
          </div>
          <span className="text-xs tabular-nums text-text-gray-light">
            {c.estado === 'borrador'
              ? porcentaje ?? (c.monto_total > 0 ? importe(c.monto_total, c.moneda) : 'Sin monto')
              : porcentaje && c.cobranza.total === 0
                ? porcentaje
                : `Total ${importe(c.cobranza.total, c.moneda)} · saldo ${importe(c.cobranza.saldo, c.moneda)}`}
          </span>
        </div>
      }
    >
      <p className="truncate text-[15px] font-bold text-white">{c.clientes.join(', ') || 'Sin cliente'}</p>
      <p className="truncate text-xs text-text-gray-light">
        {c.tipo_nombre}
        {c.causas[0] ? ` · ${c.causas[0]}` : ''}
      </p>
      {c.cobranza.vencido > 0 && (
        <p className="mt-0.5 text-xs text-warning">
          Vencido {importe(c.cobranza.vencido, c.moneda)} · {c.cobranza.dias_mora_max} {c.cobranza.dias_mora_max === 1 ? 'día' : 'días'} de mora
        </p>
      )}
      {c.cobranza.vencido === 0 && c.cobranza.proxima?.vencimiento && c.estado === 'vigente' && (
        <p className="mt-0.5 text-xs text-text-gray-light">Próximo vencimiento: {fechaLarga(c.cobranza.proxima.vencimiento)} · {importe(c.cobranza.proxima.saldo, c.moneda)}</p>
      )}
    </FilaLista>
  );
}

/** "Alta de contrato": despliega los tipos con una línea que explica cada uno. */
function MenuAlta({ tipos }: { tipos: InfoTipo[] }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const navegar = useNavigate();

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  return (
    <div className="relative" ref={caja}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => setAbierto(!abierto)}
        disabled={tipos.length === 0}
        className="inline-flex h-9 items-center gap-2 rounded-sharp bg-gradient-to-br from-silver via-silver-deep to-silver px-4 text-xs font-bold uppercase tracking-[0.08em] text-structural-black hover:brightness-110 focus-visible:ring-2 focus-visible:ring-silver disabled:opacity-50"
      >
        <PlusIcon className="size-3.5" aria-hidden />
        Alta de contrato
        <ChevronDownIcon className={`size-3.5 transition-transform ${abierto ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {abierto && (
        <div role="menu" aria-label="Tipo de contrato" className="vidrio absolute right-0 z-30 mt-2 w-[min(92vw,26rem)] overflow-hidden rounded-sharp border border-line bg-graphite/95 shadow-2xl">
          {tipos.map((t) => (
            <button
              key={t.id}
              type="button"
              role="menuitem"
              onClick={() => navegar(`/contratos/nuevo?tipo=${t.id}`)}
              className="block w-full border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-graphite-raised focus-visible:bg-graphite-raised focus-visible:outline-none"
            >
              <span className="block text-sm font-bold text-white">{t.nombre}</span>
              <span className="mt-0.5 block text-xs leading-snug text-text-gray-light">{t.descripcion}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
