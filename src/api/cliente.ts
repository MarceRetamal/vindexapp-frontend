import { ESTUDIO_ID, pedido } from './http';

export interface Cliente {
  id: string;
  nombre: string;
  apellido: string;
  dni: string | null;
  domicilio: string | null;
  localidad: string | null;
  telefono_fijo: string | null;
  whatsapp: string | null;
  email: string | null;
  estado: 'Activo' | 'Potencial' | 'Inactivo';
  notas: string | null;
  /** La API lo devuelve como 0 o 1. Solo con 1 salen los recordatorios por WhatsApp. */
  acepta_whatsapp?: number | boolean;
  creado_en: number;
}

export interface DatosCliente {
  nombre: string;
  apellido: string;
  dni?: string;
  domicilio?: string;
  localidad?: string;
  telefono_fijo?: string;
  whatsapp?: string;
  email?: string;
  estado?: Cliente['estado'];
  notas?: string;
  acepta_whatsapp?: boolean;
}

export interface CausaSugerida {
  id: string;
  numero_causa: string;
  caratula: string | null;
  organismo: string | null;
  fecha_inicio: string | null;
  certeza: 'alta' | 'posible';
  motivo: string;
  /** Si coincide por número con un expediente que el cliente ya tiene: se vincula con ese, no se crea otro. */
  expediente_existente: { id: string; caratula: string } | null;
}

export const api = {
  listarClientes: () => pedido<Cliente[]>(`/clientes?estudio_id=${ESTUDIO_ID}`),

  obtenerCliente: (id: string) => pedido<Cliente>(`/clientes/${id}`),

  crearCliente: (datos: DatosCliente) =>
    pedido<{ id: string }>('/clientes', {
      method: 'POST',
      body: JSON.stringify({ estudio_id: ESTUDIO_ID, ...datos }),
    }),

  /** Causas importadas del portal, todavía sin vincular, cuya carátula puede ser de este cliente. */
  causasSugeridas: (id: string) => pedido<CausaSugerida[]>(`/clientes/${id}/causas-sugeridas`),

  /** Crea un expediente del cliente por cada causa, con los datos del portal, y lo vincula con ella. */
  crearExpedientesDesdeCausas: (id: string, causaIds: string[]) =>
    pedido<{ expedientes: { id: string; causa_portal_id: string; caratula: string; novedades_vinculadas: number }[] }>(
      `/clientes/${id}/causas-portal`,
      { method: 'POST', body: JSON.stringify({ causa_portal_ids: causaIds }) }
    ),

  actualizarCliente: (id: string, datos: Partial<DatosCliente>) =>
    pedido<Cliente>(`/clientes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(datos),
    }),

  /** Con `conContenido` borra también todo lo que cuelga del cliente (la API lo exige como confirmación). */
  eliminarCliente: (id: string, conContenido = false) =>
    pedido<{ id: string; eliminado: true }>(`/clientes/${id}${conContenido ? '?con_contenido=1' : ''}`, {
      method: 'DELETE',
    }),
};

export interface ExpedienteDisponible {
  id: string;
  caratula: string;
  numero: string | null;
  juzgado: string | null;
  fuero: string | null;
  rol_profesional: import('./expedientes').RolProfesional | null;
  inicio: string | null;
  certeza: 'alta' | 'posible' | null;
  motivo: string | null;
}

export const apiAsignacion = {
  disponibles: (clienteId: string) => pedido<ExpedienteDisponible[]>(`/clientes/${encodeURIComponent(clienteId)}/expedientes-disponibles`),
  asignar: (clienteId: string, expedienteIds: string[], rol: import('./expedientes').RolProfesional | null) =>
    pedido<{ ok: true; asignados: number }>(`/clientes/${encodeURIComponent(clienteId)}/expedientes`, {
      method: 'POST',
      body: JSON.stringify({ expediente_ids: expedienteIds, ...(rol ? { rol_profesional: rol } : {}) }),
    }),
};
