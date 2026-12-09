import { Link } from 'react-router';
import { CalendarClockIcon, TriangleAlertIcon, UserRoundCheckIcon } from 'lucide-react';
import type { AgendaDia } from '../api/dashboard';
import { fechaCorta, haceCuanto } from '../lib/fechas';

/**
 * Avisos de salud del sistema, arriba de todo en "Mi día": sin ellos un portal que no se pudo leer se confunde con
 * "no hay novedades", y un calendario judicial vencido, con "no hay vencimientos". Solo aparecen cuando hay algo que decir.
 */
export function AvisosDelSistema({ portal, calendario, roles }: Pick<AgendaDia, 'portal' | 'calendario' | 'roles'>) {
  if (!portal && !calendario && !roles) return null;
  return (
    <div className="mt-6 flex flex-col gap-3" aria-label="Avisos del sistema">
      {portal && (
        <div
          role={portal.nivel === 'falla' ? 'alert' : 'status'}
          className={`flex items-start gap-3 rounded-md border px-4 py-3 text-sm ${portal.nivel === 'falla' ? 'border-warning bg-warning/10 text-white' : 'border-warning/50 text-silver'}`}
        >
          <TriangleAlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-warning" strokeWidth={2} />
          <div className="min-w-0">
            <p className="font-bold text-white">{portal.nivel === 'falla' ? 'El portal no se está leyendo' : 'La última lectura del portal falló'}</p>
            <p className="mt-0.5">{portal.motivo}</p>
            <p className="mt-1 text-xs text-silver-deep">
              {portal.ultimo_ok === null ? 'Todavía no hubo ninguna lectura buena.' : `Última lectura buena ${haceCuanto(portal.ultimo_ok)}.`}
              {portal.nivel === 'falla' ? ' Mientras tanto, revisá las notificaciones directamente en el portal.' : ''}
            </p>
          </div>
        </div>
      )}
      {calendario && (
        <div role="status" className="flex items-start gap-3 rounded-md border border-warning/50 px-4 py-3 text-sm text-silver">
          <CalendarClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-warning" strokeWidth={2} />
          <div className="min-w-0">
            <p className="font-bold text-white">
              {calendario.verificado_hasta === null ? 'No hay calendario judicial cargado' : 'El calendario judicial está por vencer'}
            </p>
            <p className="mt-0.5">
              {calendario.verificado_hasta === null
                ? 'Sin feriados ni feria, los plazos no se pueden calcular.'
                : `Está verificado hasta el ${fechaCorta(calendario.verificado_hasta)}${calendario.dias_restantes !== null ? ` (${calendario.dias_restantes > 0 ? `quedan ${calendario.dias_restantes} días` : 'ya venció'})` : ''}. Después de esa fecha el motor de plazos no calcula.`}{' '}
              <Link to="/plazos" className="underline underline-offset-4 hover:text-white">Cargar el próximo período</Link>
            </p>
          </div>
        </div>
      )}
      {roles && (
        <div role="status" className="flex items-start gap-3 rounded-md border border-line px-4 py-3 text-sm text-silver">
          <UserRoundCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-silver" strokeWidth={2} />
          <div className="min-w-0">
            <p className="font-bold text-white">
              {roles.sin_rol_procesal === 1 ? 'Hay 1 causa sin rol procesal' : `Hay ${roles.sin_rol_procesal} causas sin rol procesal`}
            </p>
            <p className="mt-0.5">
              Sin saber de qué lado estás, el sistema no puede decir si un plazo vence para vos o lo tiene que cumplir la otra parte.{' '}
              <Link to="/expedientes?sin_rol_procesal=1" className="underline underline-offset-4 hover:text-white">Marcarlos ahora</Link>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
