import { pedido } from './http';

/** Análisis de un proveído hecho por la IA (ya con los nombres restituidos). */
export interface AnalisisProveido {
  resumen: string;
  que_dispone: string;
  accion: string;
  plazo: { dias: number | null; tipo: 'habiles' | 'corridos' | 'no_indica'; fundamento: string };
  urgencia: 'alta' | 'media' | 'baja';
  normas: { cita: string; contenido: string; verificada: boolean }[];
  advertencias: string[];
}

export interface EstadoIa {
  habilitada: boolean;
  modelo: string;
  consumo_mes_usd: number;
  tope_mes_usd: number;
}

export interface RespuestaTexto {
  id: string;
  texto: string;
  /** Cuántos datos personales se reemplazaron antes de enviar. */
  anonimizados: number;
}

/** Lo que saldría hacia la IA, ya anonimizado (vista previa: no se envía nada ni se cobra). */
export interface VistaPrevia {
  vista_previa: true;
  enviado: string;
  caracteres: number;
  tokens_aproximados: number;
  /** Cuántos datos personales se reemplazaron. */
  anonimizados: number;
  /** Nombres que podrían haber quedado sin ocultar (detección automática, puede marcar de más). */
  posibles_nombres: string[];
}

export interface MensajeConsulta {
  rol: 'abogado' | 'ia';
  texto: string;
}

export const api = {
  estado: () => pedido<EstadoIa>('/ia/estado'),
  /** Último análisis guardado de una novedad (no consume). 404 si no tiene. */
  analisisGuardado: (novedadId: string) =>
    pedido<{ id: string; analisis: AnalisisProveido; creado_en: number }>(`/ia/proveido/${encodeURIComponent(novedadId)}`),
  // `ocultar`: nombres que el abogado pidió ocultar a mano tras mirar la vista previa.
  analizarProveido: (novedadId: string, rehacer = false, ocultar: string[] = []) =>
    pedido<{ id: string; analisis: AnalisisProveido; creado_en: number; guardado: boolean }>(`/ia/proveido/${encodeURIComponent(novedadId)}`, {
      method: 'POST',
      body: JSON.stringify({ rehacer, ocultar }),
    }),
  vistaPreviaProveido: (novedadId: string, ocultar: string[] = []) =>
    pedido<VistaPrevia>(`/ia/proveido/${encodeURIComponent(novedadId)}`, {
      method: 'POST',
      body: JSON.stringify({ vista_previa: true, ocultar }),
    }),
  estrategia: (expediente_id: string, pregunta?: string, ocultar: string[] = []) =>
    pedido<RespuestaTexto>('/ia/estrategia', { method: 'POST', body: JSON.stringify({ expediente_id, pregunta, ocultar }) }),
  vistaPreviaEstrategia: (expediente_id: string, pregunta?: string, ocultar: string[] = []) =>
    pedido<VistaPrevia>('/ia/estrategia', { method: 'POST', body: JSON.stringify({ expediente_id, pregunta, ocultar, vista_previa: true }) }),
  escrito: (expediente_id: string, tipo: string, instrucciones?: string, ocultar: string[] = []) =>
    pedido<RespuestaTexto>('/ia/escrito', { method: 'POST', body: JSON.stringify({ expediente_id, tipo, instrucciones, ocultar }) }),
  vistaPreviaEscrito: (expediente_id: string, tipo: string, instrucciones?: string, ocultar: string[] = []) =>
    pedido<VistaPrevia>('/ia/escrito', { method: 'POST', body: JSON.stringify({ expediente_id, tipo, instrucciones, ocultar, vista_previa: true }) }),
  consulta: (mensajes: MensajeConsulta[], expediente_id?: string, ocultar: string[] = []) =>
    pedido<RespuestaTexto>('/ia/consulta', { method: 'POST', body: JSON.stringify({ mensajes, expediente_id, ocultar }) }),
  vistaPreviaConsulta: (mensajes: MensajeConsulta[], expediente_id?: string, ocultar: string[] = []) =>
    pedido<VistaPrevia>('/ia/consulta', { method: 'POST', body: JSON.stringify({ mensajes, expediente_id, ocultar, vista_previa: true }) }),
};

export const AVISO_IA =
  'Generado por inteligencia artificial sobre datos anonimizados. Es una propuesta: verificá normas, plazos y hechos antes de usarla.';
