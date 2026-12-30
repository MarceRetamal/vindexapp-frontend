import { pedido } from './http';

export interface ConfiguracionEstudio {
  /** Solo el titular puede cambiar algo, y nunca en la demostración. */
  puede_editar: boolean;
  whatsapp: {
    /** El sistema (token y número emisor de VINDEX) está listo para enviar. */
    plataforma_lista: boolean;
    /** Número cargado, enmascarado (+54 9 221 •••• 3456). */
    numero: string | null;
    verificado: boolean;
    origen: 'estudio' | 'entorno' | null;
    pendiente_de_verificar: boolean;
  };
  portal: {
    cargado: boolean;
    /** true = lo cargó el propio estudio (cifrado en el sistema). */
    propio: boolean;
    /** Domicilio electrónico enmascarado. */
    etiqueta: string | null;
    actualizado_en: number | null;
    cifrado_listo: boolean;
  };
  mercado_pago:
    | { conectado: false }
    | {
        conectado: true;
        /** Nombre de la cuenta en Mercado Pago. */
        cuenta: string;
        /** Comisión sin IVA, en centésimos de punto (156 = 1,56 %). */
        comision_bp: number;
        plazo_dias: number;
        actualizado_en: number;
        leido_en: number | null;
        /** Por qué falló la última consulta de pagos; null si salió bien. */
        error: string | null;
      };
}

/** Datos del estudio que van en los escritos (el domicilio procesal sale de acá). */
export interface DatosEstudio {
  nombre: string;
  matricula: string | null;
  domicilio: string | null;
  localidad: string | null;
  domicilio_procesal: string | null;
  puede_editar: boolean;
}

export type CambiosEstudio = Partial<Omit<DatosEstudio, 'puede_editar'>>;

export const api = {
  obtenerEstudio: () => pedido<DatosEstudio>('/configuracion/estudio'),
  guardarEstudio: (cambios: CambiosEstudio) =>
    pedido<DatosEstudio>('/configuracion/estudio', { method: 'PATCH', body: JSON.stringify(cambios) }),

  obtener: () => pedido<ConfiguracionEstudio>('/configuracion'),

  /** Carga o cambia el número y manda un código a ese número por WhatsApp. */
  cargarWhatsApp: (numero: string) =>
    pedido<{ verificado: boolean; numero: string; vence_en_minutos?: number; sin_cambios?: boolean }>('/configuracion/whatsapp', {
      method: 'PUT',
      body: JSON.stringify({ numero }),
    }),
  verificarWhatsApp: (codigo: string) =>
    pedido<{ verificado: true }>('/configuracion/whatsapp/verificar', { method: 'POST', body: JSON.stringify({ codigo }) }),
  quitarWhatsApp: () => pedido<{ ok: true }>('/configuracion/whatsapp', { method: 'DELETE' }),

  /** Comprueba las credenciales en el portal y, solo si las acepta, las guarda cifradas. */
  cargarPortal: (domicilio: string, clave: string) =>
    pedido<{ cargado: true; etiqueta: string }>('/configuracion/portal', { method: 'PUT', body: JSON.stringify({ domicilio, clave }) }),
  /** Comprueba el Access Token en Mercado Pago y, solo si lo acepta, lo guarda cifrado. */
  conectarMercadoPago: (d: { credencial: string; comision_bp: number; plazo_dias: number }) =>
    pedido<{ conectado: true; cuenta: string }>('/configuracion/mercado-pago', { method: 'PUT', body: JSON.stringify(d) }),
  cambiarTarifa: (d: { comision_bp: number; plazo_dias: number }) => pedido<{ comision_bp: number }>('/configuracion/mercado-pago', { method: 'PATCH', body: JSON.stringify(d) }),
  desconectarMercadoPago: () => pedido<{ ok: true }>('/configuracion/mercado-pago', { method: 'DELETE' }),
  quitarPortal: () => pedido<{ ok: true }>('/configuracion/portal', { method: 'DELETE' }),
};
