import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/componentes/ui/button';
import { api, type DatosOficio, type HonorarioOficio, type HonorariosDeOficio } from '../../api/contabilidad';
import { api as expedientesApi, type Expediente } from '../../api/expedientes';
import { MEDIOS, importe } from '../../lib/contratos';
import { fechaCorta, hoyEnArgentina } from '../../lib/fechas';
import { EmptyState } from '../EmptyState';
import { ErrorBanner } from '../ErrorBanner';
import { ListSkeleton } from '../ListSkeleton';
import { Elegir, Monto, Seccion, Texto, botonPrincipal, botonSecundario } from '../contratos/campos';
import { BotonAnular } from './BotonAnular';

const ROLES = { deas: 'DEAS', asesor_incapaces: 'Asesor de incapaces' } as const;
const PASO: Record<HonorarioOficio['estado'], string> = { regulada: 'Regulada', firme: 'Firme', fondos_pedidos: 'Fondos pedidos', cobrada: 'Cobrada', anulada: 'Anulada' };
const FILTROS = [
  { valor: 'pendientes', texto: 'Por cobrar' },
  { valor: 'cobrados', texto: 'Cobrados y anulados' },
] as const;

/** Honorarios que paga la Procuración por actuaciones DEAS o como asesor ad hoc. Nunca son deuda del cliente. */
export function HonorariosOficio({ alCambiar }: { alCambiar: () => void }) {
  const [datos, setDatos] = useState<HonorariosDeOficio | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['valor']>('pendientes');
  const [nuevo, setNuevo] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setDatos(await api.oficio());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los honorarios de oficio.');
    }
  }, []);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  const actualizar = () => {
    void cargar();
    alCambiar();
  };

  if (!datos) return error ? <ErrorBanner message={error} /> : <ListSkeleton rows={4} />;
  const r = datos.resumen;
  const visibles = datos.honorarios.filter((h) => (h.dias_esperando !== null) === (filtro === 'pendientes'));
  return (
    <div className="flex flex-col gap-4">
      {error && <ErrorBanner message={error} />}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="text-sm tabular-nums text-silver">
          <p>
            Por cobrar: <strong className="text-white">{importe(r.jus_pendientes, 'JUS')}</strong> en {r.pendientes} {r.pendientes === 1 ? 'regulación' : 'regulaciones'}
            {r.estimado > 0 && <>, unos {importe(r.estimado)}{r.sin_valor > 0 && ` (${r.sin_valor} sin valor del Jus cargado)`}</>}
          </p>
          <p className="mt-1 text-xs text-text-gray-light">
            Cobrado en {datos.hoy.slice(0, 4)}: {importe(r.cobrado_en_el_anio)}
            {r.retenido_en_el_anio > 0 && ` · retenido ${importe(r.retenido_en_el_anio)}`}
          </p>
        </div>
        {!nuevo && (
          <Button type="button" className={`${botonPrincipal} h-9`} onClick={() => setNuevo(true)}>
            Cargar regulación
          </Button>
        )}
      </div>
      {nuevo && (
        <FormRegulacion
          onCerrar={() => setNuevo(false)}
          onGuardado={() => {
            setNuevo(false);
            setFiltro('pendientes');
            actualizar();
          }}
        />
      )}
      <div className="flex gap-2" role="group" aria-label="Qué honorarios ver">
        {FILTROS.map((f) => (
          <button
            key={f.valor}
            type="button"
            aria-pressed={filtro === f.valor}
            onClick={() => setFiltro(f.valor)}
            className={`rounded-sharp border px-3 py-1.5 text-xs ${filtro === f.valor ? 'border-silver text-white' : 'border-line text-text-gray-light hover:text-white'}`}
          >
            {f.texto}
          </button>
        ))}
      </div>
      {visibles.length === 0 && <EmptyState message={filtro === 'pendientes' ? 'No hay regulaciones por cobrar.' : 'Todavía no hay honorarios de oficio cobrados.'} />}
      <ul className="flex flex-col gap-2">
        {visibles.map((h) => (
          <Fila key={h.id} h={h} alCambiar={actualizar} />
        ))}
      </ul>
    </div>
  );
}

function Fila({ h, alCambiar }: { h: HonorarioOficio; alCambiar: () => void }) {
  const [abierto, setAbierto] = useState<'cobro' | 'edicion' | null>(null);
  const pendiente = h.dias_esperando !== null;
  const caratula = h.expediente_caratula ?? 'Expediente sin carátula';
  const guardado = () => {
    setAbierto(null);
    alCambiar();
  };
  const fechas = [`Regulada ${fechaCorta(h.regulado_en)}`, h.firme_en && `firme ${fechaCorta(h.firme_en)}`, h.pedido_en && `fondos pedidos ${fechaCorta(h.pedido_en)}`, h.cobrado_en && `cobrada ${fechaCorta(h.cobrado_en)}`].filter(Boolean).join(' · ');
  return (
    <li className={`superficie p-3.5 ${h.estado === 'anulada' ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <p className="break-words text-[15px] font-bold text-white">
            {h.concepto} <span className="text-xs font-normal text-silver">· {ROLES[h.rol]} · {PASO[h.estado]}{pendiente && h.dias_esperando! > 0 ? ` hace ${h.dias_esperando} ${h.dias_esperando === 1 ? 'día' : 'días'}` : ''}</span>
          </p>
          <p className="break-words text-xs text-silver">
            {h.expediente_id ? <Link to={`/expedientes/${h.expediente_id}`} className="underline-offset-4 hover:underline">{caratula}</Link> : caratula}
            {h.expediente_numero && ` · ${h.expediente_numero}`}
          </p>
          <p className="text-xs text-text-gray-light">{fechas}</p>
          {h.notas && <p className="break-words text-xs text-text-gray-light">{h.notas}</p>}
          {pendiente && h.fuera_de_escala && <p className="text-xs text-warning">Fuera de la escala de 2 a 8 Jus: revisá la cantidad.</p>}
          {h.estado === 'anulada' && <p className="text-xs text-warning">Anulada: {h.anulado_motivo}</p>}
        </div>
        <div className="ml-auto text-right tabular-nums">
          <p className={`text-[15px] ${h.estado === 'cobrada' ? 'text-success' : h.estado === 'anulada' ? 'text-text-gray-light line-through' : 'text-white'}`}>{h.monto !== null ? importe(h.monto) : importe(h.jus, 'JUS')}</p>
          <p className="text-xs text-text-gray-light">
            {h.monto !== null ? `${importe(h.jus, 'JUS')}${h.retenciones > 0 ? ` · retenido ${importe(h.retenciones)}` : ''}` : h.estimado !== null ? `unos ${importe(h.estimado)}` : ''}
          </p>
        </div>
        {h.estado !== 'anulada' && (
          <div className="flex flex-wrap gap-2">
            {pendiente && (
              <>
                <Button type="button" size="sm" className={botonPrincipal} onClick={() => setAbierto(abierto === 'cobro' ? null : 'cobro')}>Registrar cobro</Button>
                <Button type="button" size="sm" variant="ghost" className={botonSecundario} onClick={() => setAbierto(abierto === 'edicion' ? null : 'edicion')}>Actualizar</Button>
              </>
            )}
            <BotonAnular descripcion={`${h.concepto} (${importe(h.jus, 'JUS')})`} anular={(motivo) => api.anularOficio(h.id, motivo)} alAnular={alCambiar} />
          </div>
        )}
      </div>
      {abierto === 'cobro' && <div className="mt-3"><FormCobro h={h} onCerrar={() => setAbierto(null)} onGuardado={guardado} /></div>}
      {abierto === 'edicion' && <div className="mt-3"><FormRegulacion h={h} onCerrar={() => setAbierto(null)} onGuardado={guardado} /></div>}
    </li>
  );
}

/** Alta de una regulación o, con `h`, corrección y avance (firme, fondos pedidos). */
function FormRegulacion({ h, onGuardado, onCerrar }: { h?: HonorarioOficio; onGuardado: () => void; onCerrar: () => void }) {
  const [expedientes, setExpedientes] = useState<Expediente[] | null>(null);
  const [expediente, setExpediente] = useState('');
  const [concepto, setConcepto] = useState(h?.concepto ?? '');
  const [jus, setJus] = useState(h?.jus ?? 0);
  const [regulado, setRegulado] = useState(h?.regulado_en ?? hoyEnArgentina());
  const [firme, setFirme] = useState(h?.firme_en ?? '');
  const [pedido, setPedido] = useState(h?.pedido_en ?? '');
  const [valorJus, setValorJus] = useState(h?.valor_jus ?? 0);
  const [notas, setNotas] = useState(h?.notas ?? '');
  const { error, setError, ocupado, enviar } = useEnvio(onGuardado);
  const esAlta = h === undefined;

  useEffect(() => {
    if (!esAlta) return;
    expedientesApi
      .listarExpedientes()
      .then((lista) => setExpedientes(lista.filter((e) => e.rol_profesional === 'deas' || e.rol_profesional === 'asesor_incapaces')))
      .catch(() => setError('No se pudo cargar la lista de expedientes.'));
  }, [esAlta, setError]);

  function guardar() {
    const datos: DatosOficio = { concepto: concepto.trim(), jus, regulado_en: regulado, firme_en: firme || null, pedido_en: pedido || null, valor_jus: valorJus || null, notas: notas.trim() || null };
    void enviar(() => (h ? api.corregirOficio(h.id, datos) : api.cargarOficio(expediente, datos)));
  }

  return (
    <Seccion titulo={esAlta ? 'Cargar una regulación' : 'Actualizar la regulación'} descripcion="Una carga por cada regulación: la misma causa puede tener varias. Las fechas que todavía no pasaron van vacías.">
      {error && <ErrorBanner message={error} />}
      {expedientes?.length === 0 && <p className="text-sm text-warning">No hay expedientes marcados como DEAS ni como asesor de incapaces. El rol se elige en la ficha del expediente.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {esAlta && (
          <Elegir
            etiqueta="Expediente de oficio"
            className="sm:col-span-2"
            valor={expediente}
            onCambio={setExpediente}
            opciones={[{ valor: '', texto: expedientes ? 'Elegí el expediente' : 'Cargando…' }, ...(expedientes ?? []).map((e) => ({ valor: e.id, texto: [e.caratula, e.numero].filter(Boolean).join(' · ') }))]}
          />
        )}
        <Texto etiqueta="Actuación regulada" className="sm:col-span-2" valor={concepto} onCambio={setConcepto} placeholder="Ej.: Audiencia, dictamen, toda la causa" />
        <Monto etiqueta="Cantidad regulada" moneda="JUS" centavos={jus} onCambio={setJus} />
        <Texto etiqueta="Fecha de la regulación" tipo="date" valor={regulado} onCambio={setRegulado} />
        <Texto etiqueta="Quedó firme" tipo="date" valor={firme} onCambio={setFirme} />
        <Texto etiqueta="Fondos pedidos" tipo="date" valor={pedido} onCambio={setPedido} />
        <Monto etiqueta="Valor de un Jus, opcional" centavos={valorJus} onCambio={setValorJus} ayuda="Solo para estimar. Al libro entra lo que cobres." />
        <Texto etiqueta="Notas (opcional)" className="sm:col-span-2 lg:col-span-3" valor={notas} onCambio={setNotas} />
      </div>
      <Botones ocupado={ocupado} deshabilitado={(esAlta && expediente === '') || concepto.trim() === '' || jus <= 0 || regulado === ''} onGuardar={guardar} onCerrar={onCerrar} />
    </Seccion>
  );
}

function FormCobro({ h, onGuardado, onCerrar }: { h: HonorarioOficio; onGuardado: () => void; onCerrar: () => void }) {
  const [fecha, setFecha] = useState(hoyEnArgentina());
  const [monto, setMonto] = useState(0);
  const [retenciones, setRetenciones] = useState(0);
  const [medio, setMedio] = useState('transferencia');
  const [comprobante, setComprobante] = useState('');
  const { error, ocupado, enviar } = useEnvio(onGuardado);
  return (
    <Seccion titulo="Registrar el cobro" descripcion="Si un solo depósito paga varias regulaciones, registrá en cada una la parte que le corresponde.">
      {error && <ErrorBanner message={error} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Monto etiqueta="Depositado" centavos={monto} onCambio={setMonto} ayuda="Lo que entró a tu cuenta." />
        <Monto etiqueta="Retenido" centavos={retenciones} onCambio={setRetenciones} ayuda="Si te descontaron algo." />
        <Texto etiqueta="Fecha del cobro" tipo="date" valor={fecha} onCambio={setFecha} />
        <Elegir etiqueta="Medio" valor={medio} onCambio={setMedio} opciones={MEDIOS} />
        <Texto etiqueta="N° de comprobante (opcional)" valor={comprobante} onCambio={setComprobante} />
      </div>
      <Botones ocupado={ocupado} deshabilitado={monto <= 0 || fecha === ''} onGuardar={() => void enviar(() => api.cobrarOficio(h.id, { fecha, monto, retenciones, medio, comprobante: comprobante.trim() || undefined }))} onCerrar={onCerrar} />
    </Seccion>
  );
}

function Botones({ ocupado, deshabilitado, onGuardar, onCerrar }: { ocupado: boolean; deshabilitado: boolean; onGuardar: () => void; onCerrar: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" className={`${botonPrincipal} h-9`} disabled={ocupado || deshabilitado} onClick={onGuardar}>
        {ocupado ? 'Guardando…' : 'Guardar'}
      </Button>
      <Button type="button" variant="ghost" className={`${botonSecundario} h-9`} disabled={ocupado} onClick={onCerrar}>
        Cancelar
      </Button>
    </div>
  );
}

function useEnvio(alTerminar: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  async function enviar(accion: () => Promise<unknown>) {
    setOcupado(true);
    setError(null);
    try {
      await accion();
      alTerminar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
      setOcupado(false);
    }
  }
  return { error, setError, ocupado, enviar };
}
