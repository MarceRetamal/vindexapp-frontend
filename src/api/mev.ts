import { pedido } from './http';

export type VeredictoMev = 'ingreso_ok' | 'verificacion_humana' | 'bloqueado' | 'ingreso_rechazado' | 'sin_respuesta' | 'pagina_distinta';

export interface PasoDiagnosticoMev {
  paso: 'pagina_de_ingreso' | 'ingreso' | 'organismos';
  estado_http: number | null;
  ruta_final: string | null;
  verificacion_humana: boolean;
  bloqueo_de_red: boolean;
  nota?: string;
}

export interface PantallaOrganismosMev {
  accion: string | null;
  campos: { nombre: string; tipo: string; opciones: number }[];
  departamentos: string[];
  menu: string[];
}

export interface DiagnosticoMev {
  veredicto: VeredictoMev;
  pasos: PasoDiagnosticoMev[];
  departamentos: string[];
  /** Estructura de la pantalla posterior al ingreso (null = no se llegó). */
  pantalla_organismos: PantallaOrganismosMev | null;
}

export const api = {
  /** Prueba de conexión: entra a MEV una vez desde el servidor y describe la pantalla que sigue al ingreso. No abre causas ni guarda nada. */
  probar: (datos: { usuario: string; clave: string; depto?: string }) =>
    pedido<DiagnosticoMev>('/mev/prueba', { method: 'POST', body: JSON.stringify(datos) }),
};
