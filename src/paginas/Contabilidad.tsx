import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@/componentes/ui/button';
import { api, type CuentaResumida, type GastoMensual, type MesContable } from '../api/contabilidad';
import type { Moneda } from '../api/contratos';
import { sesionActual } from '../api/whoami';
import { moverMes, nombreDelMes } from '../lib/contabilidad';
import { MONEDAS, NOMBRE_MONEDA, importe } from '../lib/contratos';
import { hoyEnArgentina } from '../lib/fechas';
import { CampoBusqueda } from '../componentes/BarraFiltros';
import { EmptyState } from '../componentes/EmptyState';
import { ErrorBanner } from '../componentes/ErrorBanner';
import { ListSkeleton } from '../componentes/ListSkeleton';
import { PageHeader } from '../componentes/PageHeader';
import { Cupones } from '../componentes/contabilidad/Cupones';
import { FormMovimiento } from '../componentes/contabilidad/FormMovimiento';
import { GastosMensuales } from '../componentes/contabilidad/GastosMensuales';
import { HonorariosOficio } from '../componentes/contabilidad/HonorariosOficio';
import { ListaRenglones } from '../componentes/contabilidad/ListaRenglones';
import { Monto, botonPrincipal } from '../componentes/contratos/campos';

type Pestana = 'libro' | 'clientes' | 'cupones' | 'oficio' | 'mensuales';
const PESTANAS: { valor: Pestana; texto: string }[] = [
  { valor: 'libro', texto: 'Libro' },
  { valor: 'clientes', texto: 'Clientes' },
  { valor: 'cupones', texto: 'Cupones' },
  { valor: 'oficio', texto: 'De oficio' },
  { valor: 'mensuales', texto: 'Gastos mensuales' },
];
const CERO = { honorarios: 0, otros_ingresos: 0, gastos: 0, neto: 0, fondos_de_clientes: 0 };

/** Contabilidad del estudio: qué se cobró, qué se gastó, qué quedó y qué falta cobrar. Solo el titular. */
export function Contabilidad() {
  const esTitular = sesionActual().usuario?.rol === 'titular';
  const mesActual = hoyEnArgentina().slice(0, 7);
  const [mes, setMes] = useState(mesActual);
  const [datos, setDatos] = useState<MesContable | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pestana, setPestana] = useState<Pestana>('libro');
  const [cargando, setCargando] = useState(false);
  const [version, setVersion] = useState(0);
  const pedidoActual = useRef(0);

  const cargar = useCallback(async () => {
    if (!esTitular) return;
    // Si se pasan los meses rápido, vale solo la última respuesta.
    const n = ++pedidoActual.current;
    try {
      const r = await api.mes(mes);
      if (n !== pedidoActual.current) return;
      setDatos(r);
      setError(null);
    } catch (e) {
      if (n === pedidoActual.current) setError(e instanceof Error ? e.message : 'No se pudo cargar la contabilidad.');
    }
    if (n === pedidoActual.current) setVersion((v) => v + 1);
  }, [mes, esTitular]);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  if (!esTitular) {
    return (
      <div>
        <PageHeader eyebrow="Estudio" title="Contabilidad" />
        <EmptyState message="Solo el titular del estudio puede ver la contabilidad." />
      </div>
    );
  }

  const alDia = datos?.mes === mes ? datos : null;
  return (
    <div>
      <PageHeader
        eyebrow="Estudio"
        title="Contabilidad"
        descripcion="Lo que efectivamente se cobró y se pagó cada mes. Los pagos de los contratos y los honorarios de oficio entran solos."
        ctaLabel="Registrar movimiento"
        onCta={() => setCargando(true)}
      />
      {error && <ErrorBanner message={error} />}
      {cargando && (
        <FormMovimiento
          onCerrar={() => setCargando(false)}
          onGuardado={() => {
            setCargando(false);
            void cargar();
          }}
        />
      )}

      <div className="mb-4 flex items-center gap-1">
        <button type="button" aria-label="Mes anterior" className="rounded-md p-2 text-silver hover:bg-white/5 hover:text-white" onClick={() => setMes(moverMes(mes, -1))}>
          <ChevronLeftIcon className="size-5" aria-hidden />
        </button>
        <h2 className="min-w-40 text-center text-[15px] font-bold text-white first-letter:uppercase" aria-live="polite">
          {nombreDelMes(mes)}
        </h2>
        <button type="button" aria-label="Mes siguiente" disabled={mes >= mesActual} className="rounded-md p-2 text-silver hover:bg-white/5 hover:text-white disabled:opacity-30" onClick={() => setMes(moverMes(mes, 1))}>
          <ChevronRightIcon className="size-5" aria-hidden />
        </button>
      </div>

      {alDia && <Cifras datos={alDia} />}
      {alDia && alDia.gastos_por_confirmar.length > 0 && <PorConfirmar gastos={alDia.gastos_por_confirmar} mes={mes} alCambiar={() => void cargar()} />}

      <div className="mb-5 flex gap-5 overflow-x-auto border-b border-line" role="tablist" aria-label="Secciones de contabilidad">
        {PESTANAS.map((p) => (
          <button
            key={p.valor}
            type="button"
            role="tab"
            aria-selected={pestana === p.valor}
            onClick={() => setPestana(p.valor)}
            className={`-mb-px whitespace-nowrap border-b-2 px-1 pb-2.5 text-sm transition-colors ${pestana === p.valor ? 'border-silver font-bold text-white' : 'border-transparent text-text-gray-light hover:text-white'}`}
          >
            {p.texto}
          </button>
        ))}
      </div>

      {pestana === 'libro' &&
        (!alDia ? (
          !error && <ListSkeleton rows={5} />
        ) : alDia.renglones.length === 0 ? (
          <EmptyState message="No hay movimientos en este mes." />
        ) : (
          <ListaRenglones renglones={alDia.renglones} alCambiar={() => void cargar()} />
        ))}
      {pestana === 'clientes' && <Cuentas key={version} />}
      {pestana === 'cupones' && <Cupones alCambiar={() => void cargar()} />}
      {pestana === 'oficio' && <HonorariosOficio alCambiar={() => void cargar()} />}
      {pestana === 'mensuales' && <GastosMensuales alCambiar={() => void cargar()} />}
    </div>
  );
}

function Cifras({ datos }: { datos: MesContable }) {
  const t = datos.resumen.ARS ?? CERO;
  const deuda = datos.por_cobrar.ARS;
  const otras = (['USD', 'JUS'] as Moneda[]).filter((m) => datos.resumen[m] ?? (datos.por_cobrar[m]?.saldo ?? 0) > 0);
  return (
    <>
      <dl className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Cifra etiqueta="Cobrado" valor={importe(t.honorarios + t.otros_ingresos)} detalle={t.otros_ingresos > 0 ? `${importe(t.honorarios)} de honorarios` : 'en el mes'} />
        <Cifra etiqueta="Gastado" valor={importe(t.gastos)} detalle="gastos del estudio en el mes" />
        <Cifra etiqueta="Neto" valor={importe(t.neto)} detalle="cobrado menos gastado" tono={t.neto < 0 ? 'alerta' : t.neto > 0 ? 'ok' : undefined} />
        <Cifra etiqueta="Por cobrar" valor={importe(deuda?.saldo ?? 0)} detalle={deuda && deuda.vencido > 0 ? `${importe(deuda.vencido)} ya vencidos` : 'de todos los contratos, a hoy'} tono={deuda && deuda.vencido > 0 ? 'alerta' : undefined} />
      </dl>
      <div className="mb-6 flex flex-col gap-1 text-xs tabular-nums text-text-gray-light">
        {datos.oficio.pendientes > 0 && (
          <p>
            <strong className="text-silver">De oficio, a cargo de la Procuración:</strong> {importe(datos.oficio.jus_pendientes, 'JUS')} por cobrar.
          </p>
        )}
        {otras.map((m) => {
          const r = datos.resumen[m] ?? CERO;
          const d = datos.por_cobrar[m];
          return (
            <p key={m}>
              <strong className="text-silver">En {NOMBRE_MONEDA[m]}:</strong> {m !== 'JUS' && `cobrado ${importe(r.honorarios + r.otros_ingresos, m)} · gastado ${importe(r.gastos, m)} · `}por cobrar {importe(d?.saldo ?? 0, m)}
              {d && d.vencido > 0 ? ` (${importe(d.vencido, m)} vencido)` : ''}
            </p>
          );
        })}
        {MONEDAS.filter((m) => datos.resumen[m]?.fondos_de_clientes).map((m) => {
          const f = datos.resumen[m]!.fondos_de_clientes;
          return (
            <p key={m}>
              Por gastos de clientes {f > 0 ? 'entraron' : 'salieron'} {importe(Math.abs(f), m)} netos: no cuentan en el resultado.
            </p>
          );
        })}
      </div>
    </>
  );
}

function Cifra({ etiqueta, valor, detalle, tono }: { etiqueta: string; valor: string; detalle: string; tono?: 'ok' | 'alerta' }) {
  return (
    <div className={`superficie min-w-0 p-5 ${tono === 'alerta' ? 'border-l-2 border-l-warning' : ''}`}>
      <dt className="eyebrow">{etiqueta}</dt>
      <dd className={`mt-2 break-words text-[24px] font-light leading-tight tabular-nums ${tono === 'alerta' ? 'text-warning' : tono === 'ok' ? 'text-success' : 'text-white'}`}>{valor}</dd>
      <dd className="mt-2 text-xs text-text-gray-light">{detalle}</dd>
    </div>
  );
}

function PorConfirmar({ gastos, mes, alCambiar }: { gastos: GastoMensual[]; mes: string; alCambiar: () => void }) {
  return (
    <section className="superficie mb-6 p-5" aria-label="Gastos mensuales por confirmar">
      <h2 className="eyebrow text-silver">Gastos de {nombreDelMes(mes)} por confirmar</h2>
      <p className="mt-1 text-xs text-text-gray-light">Corregí el importe si cambió y confirmá cuando lo pagues.</p>
      <ul className="mt-3 flex flex-col gap-3">
        {gastos.map((g) => (
          <FilaPorConfirmar key={`${g.id}-${mes}`} g={g} mes={mes} alCambiar={alCambiar} />
        ))}
      </ul>
    </section>
  );
}

function FilaPorConfirmar({ g, mes, alCambiar }: { g: GastoMensual; mes: string; alCambiar: () => void }) {
  const [monto, setMonto] = useState(g.monto);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function confirmar() {
    setOcupado(true);
    setError(null);
    try {
      await api.confirmarGasto(g.id, mes, monto);
      alCambiar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo confirmar.');
      setOcupado(false);
    }
  }
  return (
    <li className="flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1 basis-40 pb-1.5">
        <p className="text-sm font-bold text-white">{g.categoria}</p>
        <p className="text-xs text-text-gray-light">Día {g.dia}{g.detalle ? ` · ${g.detalle}` : ''}</p>
        {error && <p className="text-xs text-warning" role="alert">{error}</p>}
      </div>
      <Monto etiqueta="Importe" moneda={g.moneda} centavos={monto} onCambio={setMonto} className="w-36" />
      <Button type="button" className={`${botonPrincipal} h-9`} disabled={ocupado || monto <= 0} onClick={() => void confirmar()} aria-label={`Confirmar ${g.categoria}`}>
        Confirmar
      </Button>
    </li>
  );
}

function Cuentas() {
  const [cuentas, setCuentas] = useState<CuentaResumida[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  useEffect(() => {
    api.cuentas().then(setCuentas).catch((e: Error) => setError(e.message));
  }, []);
  if (error) return <ErrorBanner message={error} />;
  if (!cuentas) return <ListSkeleton rows={5} />;
  if (cuentas.length === 0) return <EmptyState message="Todavía no hay clientes con contrato firmado ni con gastos cargados. Las causas de oficio no aparecen acá." />;
  const q = busqueda.trim().toLowerCase();
  const visibles = cuentas.filter((c) => c.nombre.toLowerCase().includes(q));
  return (
    <div>
      <div className="mb-4">
        <CampoBusqueda valor={busqueda} onCambio={setBusqueda} placeholder="Nombre del cliente" etiqueta="Buscar un cliente" />
      </div>
      {visibles.length === 0 && <EmptyState message="Ningún cliente coincide con la búsqueda." />}
      <ul className="flex flex-col gap-2">
        {visibles.map((c) => {
          const debe = MONEDAS.filter((m) => (c.honorarios[m]?.saldo ?? 0) > 0);
          const vencido = MONEDAS.filter((m) => (c.honorarios[m]?.vencido ?? 0) > 0);
          return (
            <li key={c.cliente_id ?? c.nombre} className={`superficie flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-3.5 ${vencido.length > 0 ? 'border-l-2 border-l-warning' : ''}`}>
              <div className="min-w-0">
                {c.cliente_id ? (
                  <Link to={`/clientes/${c.cliente_id}`} className="text-[15px] font-bold text-white underline-offset-4 hover:underline">{c.nombre}</Link>
                ) : (
                  <span className="text-[15px] font-bold text-white">{c.nombre} <span className="text-xs font-normal text-text-gray-light">(ya no está cargado)</span></span>
                )}
                {MONEDAS.filter((m) => (c.fondos[m]?.saldo ?? 0) !== 0).map((m) => {
                  const s = c.fondos[m]!.saldo;
                  return (
                    <p key={m} className="text-xs tabular-nums text-text-gray-light">
                      {s > 0 ? `${importe(s, m)} a su favor para gastos` : `Debe ${importe(-s, m)} de gastos`}
                    </p>
                  );
                })}
              </div>
              <div className="text-right text-sm tabular-nums">
                <p className="text-white">{debe.length > 0 ? `Debe ${debe.map((m) => importe(c.honorarios[m]!.saldo, m)).join(' + ')}` : c.contratos > 0 ? 'Sin deuda de honorarios' : ''}</p>
                {vencido.length > 0 && <p className="text-xs text-warning">Vencido {vencido.map((m) => importe(c.honorarios[m]!.vencido, m)).join(' + ')}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
