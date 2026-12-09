import { pedido } from './http';

export type VeredictoMev = 'lee_la_causa' | 'verificacion_humana' | 'bloqueado' | 'ingreso_rechazado' | 'sin_respuesta' | 'pagina_distinta';

export interface PasoDiagnosticoMev {
  paso: 'pagina_de_ingreso' | 'ingreso' | 'causa';
  estado_http: number | null;
  ruta_final: string | null;
  verificacion_humana: boolean;
  bloqueo_de_red: boolean;
  nota?: string;
}

export interface DiagnosticoMev {
  veredicto: VeredictoMev;
  pasos: PasoDiagnosticoMev[];
  movimientos: number | null;
  departamentos: string[];
}

export const api = {
  /** Prueba de conexión: entra a MEV una vez desde el servidor y lee una causa. No guarda nada. */
  probar: (datos: { usuario: string; clave: string; depto: string; causa_url: string }) =>
    pedido<DiagnosticoMev>('/mev/prueba', { method: 'POST', body: JSON.stringify(datos) }),
};
