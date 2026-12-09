import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRightIcon, CheckIcon } from 'lucide-react';
import { type Novedad, type PropuestaPlazo as Propuesta } from '../api/novedades';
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
 * Plazo que el sistema propone para una novedad: la fecha de vencimiento, de dónde salen los días y el botón para
 * convertirlo en tarea. Si los días los dice el proveído se puede crear la tarea directo; si son los supletorios del
 * código hay que revisarlos primero en la calculadora. Nunca se crea nada sin que el abogado toque el botón.
 */
export function PropuestaPlazo({ novedad, propuesta, tareaId }: { novedad: DatosNovedad; propuesta: Propuesta; tareaId?: string | null }) {
  const [creando, setCreando] = useState(false);
  const [creada, setCreada] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dias = diasEntre(hoyEnArgentina(), propuesta.vencimiento);
  const habiles = propuesta.regimen === 'cpcc' ? 'hábiles' : 'corridos';
  const aConfirmar = propuesta.origen === 'proveido_a_confirmar';
  // Supletorio y "a confirmar" no se crean con un toque: se revisan primero en la calculadora.
  const supletorio = propuesta.origen === 'supletorio' || aConfirmar;
  const yaTieneTarea = creada || Boolean(tareaId);

  async function crearTarea() {
    setCreando(true);
    setError(null);
    try {
      await apiTareas.crearTareaConVencimiento({
        titulo: `Vence: ${novedad.tipo ?? 'Notificación'} (${novedad.numero_causa})`,
        fecha_limite: propuesta.vencimiento,
        expediente_id: novedad.expediente_id ?? undefined,
        descripcion: `${propuesta.dias} días ${habiles} desde la notificación del ${fechaCorta(propuesta.fecha_notificacion)}. ${propuesta.fundamento}`,
        tipo: 'Plazo',
        notificacion_id: novedad.id,
      });
      setCreada(true);
    } catch (e) {
      // Ya había una tarea para esta novedad (la creó la lectura automática o otra pestaña): no es un error.
      if ((e as { cuerpo?: { causa?: string } }).cuerpo?.causa === 'ya_existe') {
        setCreada(true);
        return;
      }
      setError(e instanceof Error ? e.message : 'No se pudo crear la tarea.');
    } finally {
      setCreando(false);
    }
  }

  return (
    <div className="mt-3 rounded-md border border-line border-l-2 border-l-silver bg-structural-black/40 p-4" aria-label="Plazo propuesto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="eyebrow">Plazo propuesto</p>
        <span className={`rounded-sm border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${supletorio ? 'border-warning/60 text-warning' : 'border-silver-deep/60 text-silver'}`}>
          {aConfirmar ? '¿Es tu plazo? Parece de otra parte' : supletorio ? 'Supletorio: verificalo' : 'Lo dice el proveído'}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-lg font-bold text-white">Vence {fechaConDia(propuesta.vencimiento)}</span>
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

      {error && <p className="mt-2 text-xs text-warning">{error}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {yaTieneTarea ? (
          <span className="inline-flex items-center gap-2 text-sm text-silver">
            <CheckIcon className="h-4 w-4" strokeWidth={1.8} />{' '}
            {creada ? `Tarea creada para el ${fechaCorta(propuesta.vencimiento)}.` : `Ya está en tus tareas (vence el ${fechaCorta(propuesta.vencimiento)}).`}{' '}
            <Link to="/tareas" className="underline underline-offset-4 hover:text-white">Ver tareas</Link>
          </span>
        ) : supletorio ? (
          <Link
            to={enlaceDeRevision(propuesta, novedad)}
            className="inline-flex h-8 items-center gap-2 rounded-sharp bg-gradient-to-br from-silver via-silver-deep to-silver px-3 text-xs font-bold uppercase tracking-[0.08em] text-structural-black hover:brightness-110"
          >
            Revisar y crear <ArrowRightIcon className="h-3.5 w-3.5" strokeWidth={2} />
          </Link>
        ) : (
          <>
            <Button
              onClick={crearTarea}
              disabled={creando}
              className="rounded-sharp bg-gradient-to-br from-silver via-silver-deep to-silver text-xs font-bold uppercase tracking-[0.08em] text-structural-black hover:brightness-110 focus-visible:ring-2 focus-visible:ring-silver"
            >
              {creando ? 'Creando…' : 'Crear tarea con este vencimiento'}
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
