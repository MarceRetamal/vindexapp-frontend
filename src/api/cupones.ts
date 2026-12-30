import type { Moneda } from './contratos';
import { pedido } from './http';

export interface Transferencia {
  alias: string | null;
  cbu: string | null;
  titular: string | null;
  cuit: string | null;
  banco: string | null;
}

export interface Cupon {
  id: string;
  numero: string;
  estado: 'emitido' | 'vencido' | 'pagado' | 'pago_anulado' | 'anulado';
  origen: 'contrato' | 'reintegro';
  contrato_id: string | null;
  contrato_numero: string | null;
  cliente_id: string | null;
  cliente_nombre: string;
  concepto: string;
  detalle: { concepto: string; vencimiento: string | null; monto: number }[];
  moneda: Moneda;
  /** En la moneda del contrato. */
  monto: number;
  /** Centavos de peso por unidad; null si es en pesos. */
  cotizacion: number | null;
  cotizacion_fuente: string | null;
  /** Centavos de peso, incluidos en el total. Es igual para todos los medios de pago. */
  costo_cobro: number;
  /** Centavos de peso a pagar. */
  total: number;
  mercado_pago: {
    enlace: string;
    comision_bp: number;
    /** Hay un pago iniciado y sin acreditar (por ejemplo, un comprobante de Rapipago). */
    pendiente: boolean;
    /** El enlace dejó de aceptar pagos (venció o el pago fue rechazado). */
    enlace_cerrado: boolean;
    /** Lo que dejó Mercado Pago, descontada la comisión. */
    neto: number | null;
    /** Mercado Pago no informó lo que descontó: es un cálculo con la tarifa cargada. */
    neto_estimado: boolean;
    disponible_en: string | null;
  } | null;
  emitido_en: string;
  vence_en: string;
  transferencia: Transferencia;
  cobrado_en: string | null;
  recibido: number | null;
  /** Después de emitirlo se registró otro pago: puede ser la misma transferencia. */
  otro_pago: boolean;
  anulado_motivo: string | null;
}

/** Un pago de Mercado Pago que el sistema no pudo registrar solo, o que se devolvió. */
export interface PagoARevisar {
  id: string;
  motivo: 'importe' | 'cupon_anulado' | 'repetido' | 'devolucion_parcial' | 'disputa' | 'devuelto' | 'recuperado';
  monto: number;
  devuelto: number;
  fecha: string | null;
  cupon_id: string;
  numero: string;
  cliente_nombre: string;
  contrato_id: string | null;
  cliente_id: string | null;
}

export interface ListaCupones {
  hoy: string;
  dias_maximos: number;
  /** null: falta cargar el alias o el CBU en la administración del portal del cliente. */
  transferencia: Transferencia | null;
  /** null: la cuenta no está conectada. */
  mercado_pago: { comision_bp: number; plazo_dias: number; error: string | null } | null;
  a_revisar: PagoARevisar[];
  cupones: Cupon[];
}

export type NuevoCupon = { vence_en: string; mercado_pago?: boolean; correo?: string } & ({ contrato_id: string; hasta_cuota_id: string; cotizacion?: number } | { cliente_id: string; monto: number; detalle?: string });

const post = (cuerpo: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(cuerpo) });
const ruta = (id: string) => `/cupones/${encodeURIComponent(id)}`;

export const api = {
  listar: () => pedido<ListaCupones>('/cupones'),
  obtener: (id: string) => pedido<Cupon & { estudio: string }>(ruta(id)),
  emitir: (c: NuevoCupon) => pedido<{ id: string }>('/cupones', post(c)),
  cobrar: (id: string, d: { fecha: string; monto: number; comprobante?: string; es_otro_pago?: boolean }) => pedido<{ id: string }>(`${ruta(id)}/cobrar`, post(d)),
  /** Pregunta ahora a Mercado Pago si se pagó. */
  consultar: (id: string) => pedido<Cupon>(`${ruta(id)}/consultar`, { method: 'POST' }),
  revisado: (pagoId: string) => pedido<{ id: string }>(`/cupones/pagos/${encodeURIComponent(pagoId)}/revisado`, { method: 'POST' }),
  anular: (id: string, motivo: string) => pedido<{ id: string }>(`${ruta(id)}/anular`, post({ motivo })),
};
