import { ESTUDIO_ID, pedido } from './http';
import type { Audiencia } from './audiencias';
import type { ActuacionConVencimiento } from './actuaciones';
import type { Tarea } from './tareas';

export interface AudienciaProxima extends Audiencia {
  expediente_caratula: string;
}

/** Una tarea extrajudicial (llamado, mail, acuerdo) no tiene expediente: los dos campos vienen en null. */
export interface TareaProxima extends Omit<Tarea, 'expediente_id'> {
  expediente_id: string | null;
  expediente_caratula: string | null;
}

export interface Dashboard {
  proximasAudiencias: AudienciaProxima[];
  vencimientosProximos: ActuacionConVencimiento[];
  tareasPendientes: {
    total: number;
    proximas: TareaProxima[];
  };
  expedientesActivos: number;
  novedadesPendientes: number;
}

export const api = {
  obtenerDashboard: () => pedido<Dashboard>(`/dashboard?estudio_id=${ESTUDIO_ID}`),
};

export type ClaseItemDia = 'tarea' | 'audiencia' | 'plazo' | 'cumplimiento';

/** Una cosa que el abogado tiene encima: tarea, audiencia o vencimiento de una actuación. */
export interface ItemDia {
  clave: string;
  clase: ClaseItemDia;
  id: string;
  titulo: string;
  /** AAAA-MM-DD */
  fecha: string;
  hora: string | null;
  /** Días desde hoy: negativo = vencida, 0 = hoy. */
  dias: number;
  expediente_id: string | null;
  caratula: string | null;
  cliente: string | null;
  detalle: string | null;
  rol: import('./expedientes').RolProfesional | null;
  /** Tarea creada sola desde un proveído, sin verificar todavía. */
  a_verificar: boolean;
}

/** Aviso de salud del portal: null cuando todo está bien. */
interface AvisoPortal {
  nivel: 'atencion' | 'falla';
  motivo: string;
  errores_consecutivos: number;
  /** ms desde epoch de la última lectura buena, o null si nunca hubo. */
  ultimo_ok: number | null;
}

/** Aviso de que el calendario judicial se acaba (45 días o menos) o no existe: null cuando hay margen. */
interface AvisoCalendario {
  verificado_hasta: string | null;
  dias_restantes: number | null;
}

export interface AgendaDia {
  hoy: string;
  items: ItemDia[];
  resumen: { vencidas: number; hoy: number; proximas: number; total: number };
  portal: AvisoPortal | null;
  calendario: AvisoCalendario | null;
  /** Expedientes activos sin rol procesal (null si no falta ninguno). */
  roles: { sin_rol_procesal: number } | null;
}

export const apiAgenda = {
  obtenerAgenda: (dias = 14) => pedido<AgendaDia>(`/dashboard/agenda?dias=${dias}`),
};
