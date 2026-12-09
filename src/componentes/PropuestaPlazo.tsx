import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRightIcon, CheckIcon } from 'lucide-react';
import { apiPlazos, type Novedad, type PropuestaPlazo as Propuesta } from '../api/novedades';
import { api as apiExpedientes } from '../api/expedientes';
import { SelectorRolProcesal } from './RolProcesal';
import { api as apiTareas } from '../api/tareas';
import { Button } from '@/componentes/ui/button';
import { diasEntre, etiquetaDias, fechaConDia, fechaCorta, hoyEnArgentina } from '../lib/fechas';

type DatosNovedad = Pick<Novedad, 'id' | 'tipo' | 'numero_causa' | 'expediente_id'>;

/** Enlace a la calculadora con la propuesta ya cargada, para revisarla y confirmarla. */
export function enlaceDeRevision(propuesta: Propuesta, novedad: DatosNovedad): string {
  const params = new URLSearchParams({
    fecha: propuesta.fecha_notificacion,
    dias: String(propuesta.dias),
    regimen: propuesta.regimen,
    titulo: `${novedad.tipo ?? 'Notificación'} (${novedad.numero_causa})`,
    calcular: '1',
  });
  if (propuesta.vista) params.set('vista', '1');
  if (propuesta.localidad) params.set('localidad', propuesta.localidad);
  if (novedad.expediente_id) params.set('expediente_id', novedad.expediente_id);
  return `/plazos?${params.toString()}`;
}

/**
 * Plazo que el sistema propone para una novedad: la fecha de vencimiento, de dónde salen los días y qué hacer con él.
 * Según de quién sea la carga:
 * - Lo dice el proveído y es tuya: se puede crear la tarea directo.
 * - Es de la parte contraria: no vence para vos; se ofrece un control de cumplimiento (una tarea aparte).
 * - No se sabe de quién es (falta tu rol procesal): se pregunta de qué lado estás y se decide o se revisa a mano.
 * - Plazo supletorio del código: hay que revisarlo primero en la calculadora.
 * Nunca se crea nada sin que el abogado toque el botón.
 */
export function PropuestaPlazo({ novedad, propuesta: inicial, tareaId }: { novedad: DatosNovedad; propuesta: Propuesta; tareaId?: string | null }) {
  const [propuesta, setPropuesta] = useState(inicial);
  useEffect(() => setPropuesta(inicial), [inicial]);
  const [creando, setCreando] = useState<'plazo' | 'control' | null>(null);
  const [creada, setCreada] = useState<'plazo' | 'control' | null>(null);
  const [guardandoRol, setGuardandoRol] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dias = diasEntre(hoyEnArgentina(), propuesta.vencimiento);
  const habiles = propuesta.regimen === 'cpcc' ? 'hábiles' : 'corridos';
  const ajeno = propuesta.origen === 'cumplimiento_ajeno';
  const aConfirmar = propuesta.origen === 'proveido_a_confirmar';
  const supletorio = propuesta.origen === 'supletorio';
  const dudoso = ajeno || aConfirmar || supletorio;
  const yaTieneTarea = creada !== null || Boolean(tareaId);

  async function crear(tipo: 'plazo' | 'control') {
    setCreando(tipo);
    setError(null);
    const desde = `${propuesta.dias} días ${habiles} desde la notificación del ${fechaCorta(propuesta.fecha_notificacion)}.`;
    try {
      await apiTareas.crearTareaConVencimiento(
        tipo === 'plazo'
          ? {
              titulo: `Vence: ${novedad.tipo ?? 'Notificación'} (${novedad.numero_causa})`,
              fecha_limite: propuesta.vencimiento,
              expediente_id: novedad.expediente_id ?? undefined,
              descripcion: `${desde} ${propuesta.fundamento}`,
              tipo: 'Plazo',
              notificacion_id: novedad.id,
            }
          : {
              titulo: `Controlar cumplimiento: ${novedad.tipo ?? 'Notificación'} (${novedad.numero_causa})`,
              fecha_limite: propuesta.vencimiento,
              expediente_id: novedad.expediente_id ?? undefined,
              descripcion: `${desde} Lo debe cumplir la otra parte: controlá que se cumpla. No vence para vos.`,
              tipo: 'Cumplimiento',
              notificacion_id: novedad.id,
            }
      );
      setCreada(tipo);
    } catch (e) {
      // Ya había una tarea para esta novedad (la creó la lectura automática o otra pestaña): no es un error.
      if ((e as { cuerpo?: { causa?: string } }).cuerpo?.causa === 'ya_existe') {
        setCreada(tipo);
        return;
      }
      setError(e instanceof Error ? e.message : 'No se pudo crear la tarea.');
    } finally {
      setCreando(null);
    }
  }

  /** Guarda el rol procesal del expediente y vuelve a pedir esta propuesta: con el rol el sistema decide de quién es la carga. */
  async function guardarRol(rol: string) {
    if (!novedad.expediente_id) return;
    setGuardandoRol(true);
    setError(null);
    try {
      await apiExpedientes.editarExpediente(novedad.expediente_id, { rol_procesal: rol });
      const r = await apiPlazos.plazosSugeridos([novedad.id]);
      const nueva = r.sugerencias[novedad.id]?.propuesta;
      setPropuesta(nueva ? nueva : { ...propuesta, rol_procesal: rol });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el rol procesal.');
    } finally {
      setGuardandoRol(false);
    }
  }

  const etiqueta = ajeno ? 'Obligación de la otra parte' : aConfirmar ? '¿Es tu plazo? No se sabe de quién es' : supletorio ? 'Supletorio: verificalo' : 'Lo dice el proveído';
  const boton = 'inline-flex h-8 items-center gap-2 rounded-sharp bg-gradient-to-br from-silver via-silver-deep to-silver px-3 text-xs font-bold uppercase tracking-[0.08em] text-structural-black hover:brightness-110';
  const botonSecundario = 'inline-flex h-8 items-center gap-2 rounded-sharp border border-line px-3 text-xs font-bold uppercase tracking-[0.08em] text-silver hover:border-silver hover:text-white disabled:opacity-50';

  return (
    <div className="mt-3 rounded-md border border-line border-l-2 border-l-silver bg-structural-black/40 p-4" aria-label="Plazo propuesto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="eyebrow">{ajeno ? 'Control de cumplimiento' : 'Plazo propuesto'}</p>
        <span className={`rounded-sm border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${dudoso ? 'border-warning/60 text-warning' : 'border-silver-deep/60 text-silver'}`}>
          {etiqueta}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-lg font-bold text-white">{ajeno ? 'La otra parte, hasta el' : 'Vence'} {fechaConDia(propuesta.vencimiento)}</span>
        <span className={`text-xs font-bold ${dias < 0 ? 'text-warning' : dias === 0 ? 'text-white' : 'text-silver-deep'}`}>{etiquetaDias(dias)}</span>
      </div>
      <p className="mt-1 text-xs text-silver">
        {propuesta.dias} días {habiles} desde la notificación del {fechaCorta(propuesta.fecha_notificacion)}
        {propuesta.localidad ? ` · calendario de ${propuesta.localidad.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())}` : ''}
      </p>

      {propuesta.cita && <blockquote className="mt-2 border-l border-line pl-3 text-xs italic text-silver-deep">{propuesta.cita}</blockquote>}
      <p className="mt-2 text-xs text-text-gray-light">{propuesta.fundamento}</p>
      {propuesta.advertencias.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 text-xs text-warning">
          {propuesta.advertencias.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      )}

      {aConfirmar && novedad.expediente_id && !yaTieneTarea && (
        <div className="mt-3 rounded-sm border border-line px-3 py-2">
          <p className="text-xs text-silver">{propuesta.rol_procesal ? 'Tu rol en esta causa (podés corregirlo):' : '¿De qué lado estás en esta causa? Con eso el sistema decide solo de quién es cada plazo.'}</p>
          <div className="mt-2">
            <SelectorRolProcesal valor={propuesta.rol_procesal} onCambio={(r) => void guardarRol(r)} deshabilitado={guardandoRol} compacto />
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-warning">{error}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {yaTieneTarea ? (
          <span className="inline-flex items-center gap-2 text-sm text-silver">
            <CheckIcon className="h-4 w-4" strokeWidth={1.8} />{' '}
            {creada === 'control'
              ? `Control de cumplimiento creado para el ${fechaCorta(propuesta.vencimiento)}.`
              : creada
                ? `Tarea creada para el ${fechaCorta(propuesta.vencimiento)}.`
                : `Ya está en tus tareas (para el ${fechaCorta(propuesta.vencimiento)}).`}{' '}
            <Link to="/tareas" className="underline underline-offset-4 hover:text-white">Ver tareas</Link>
          </span>
        ) : ajeno ? (
          <>
            <Button onClick={() => void crear('control')} disabled={creando !== null} className={boton}>
              {creando === 'control' ? 'Creando…' : 'Crear control de cumplimiento'}
            </Button>
            <Link to={enlaceDeRevision(propuesta, novedad)} className="text-xs text-silver underline-offset-4 hover:text-white hover:underline">
              Es mi plazo: revisarlo
            </Link>
          </>
        ) : aConfirmar ? (
          <>
            <Link to={enlaceDeRevision(propuesta, novedad)} className={boton}>
              Es mi plazo: revisar y crear <ArrowRightIcon className="h-3.5 w-3.5" strokeWidth={2} />
            </Link>
            <Button variant="ghost" onClick={() => void crear('control')} disabled={creando !== null} className={botonSecundario}>
              {creando === 'control' ? 'Creando…' : 'Es de la otra parte: controlar'}
            </Button>
          </>
        ) : supletorio ? (
          <Link to={enlaceDeRevision(propuesta, novedad)} className={boton}>
            Revisar y crear <ArrowRightIcon className="h-3.5 w-3.5" strokeWidth={2} />
          </Link>
        ) : (
          <>
            <Button onClick={() => void crear('plazo')} disabled={creando !== null} className={boton}>
              {creando === 'plazo' ? 'Creando…' : 'Crear tarea con este vencimiento'}
            </Button>
            <Link to={enlaceDeRevision(propuesta, novedad)} className="text-xs text-silver underline-offset-4 hover:text-white hover:underline">
              Ver el cómputo
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
