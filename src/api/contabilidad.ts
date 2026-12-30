import type { Moneda } from './contratos';
import { pedido } from './http';

export type Clase = 'honorario' | 'otro_ingreso' | 'gasto_estudio' | 'gasto_cliente' | 'reintegro' | 'adelanto' | 'devolucion';
export type PorMoneda<T> = Partial<Record<Moneda, T>>;

export interface Renglon {
  origen: 'contrato' | 'movimiento' | 'oficio' | 'cupon';
  id: string;
  fecha: string;
  tipo: 'ingreso' | 'egreso';
  clase: Clase;
  concepto: string;
  detalle: string | null;
  medio: string | null;
  moneda: Moneda;
  monto: number;
  cliente_id: string | null;
  cliente_nombre: string | null;
  expediente_id: string | null;
  expediente_caratula: string | null;
  contrato_id: string | null;
  anulado_en: number | null;
  anulado_motivo: string | null;
}

export interface TotalesPeriodo {
  honorarios: number;
  otros_ingresos: number;
  gastos: number;
  neto: number;
  fondos_de_clientes: number;
}

interface Pactado {
  pactado: number;
  pagado: number;
  vencido: number;
  por_vencer: number;
  saldo: number;
}

interface Fondos {
  gastos: number;
  reintegros: number;
  adelantos: number;
  devoluciones: number;
  /** Positivo: el cliente tiene plata a favor. Negativo: le debe gastos al estudio. */
  saldo: number;
}

export interface GastoMensual {
  id: string;
  categoria: string;
  detalle: string | null;
  monto: number;
  moneda: 'ARS' | 'USD';
  medio: string | null;
  dia: number;
  desde: string;
  activo: number;
}

/** Honorarios que paga la Procuración. Jus en centésimos, pesos en centavos. */
export interface ResumenOficio {
  pendientes: number;
  jus_pendientes: number;
  estimado: number;
  sin_valor: number;
  cobrado_en_el_anio: number;
  retenido_en_el_anio: number;
}

export interface DatosOficio {
  concepto: string;
  jus: number;
  regulado_en: string;
  firme_en: string | null;
  pedido_en: string | null;
  valor_jus: number | null;
  notas: string | null;
}

export interface HonorarioOficio extends DatosOficio {
  id: string;
  estado: 'regulada' | 'firme' | 'fondos_pedidos' | 'cobrada' | 'anulada';
  expediente_id: string | null;
  expediente_caratula: string | null;
  expediente_numero: string | null;
  rol: 'deas' | 'asesor_incapaces';
  estimado: number | null;
  fuera_de_escala: boolean;
  /** Desde el último paso; null si está cobrada o anulada. */
  dias_esperando: number | null;
  cobrado_en: string | null;
  monto: number | null;
  retenciones: number;
  anulado_motivo: string | null;
}

export interface HonorariosDeOficio {
  hoy: string;
  resumen: ResumenOficio;
  honorarios: HonorarioOficio[];
}

export interface MesContable {
  mes: string;
  hoy: string;
  renglones: Renglon[];
  resumen: PorMoneda<TotalesPeriodo>;
  por_cobrar: PorMoneda<Pactado>;
  oficio: ResumenOficio;
  gastos_por_confirmar: GastoMensual[];
}

export interface CuentaResumida {
  /** null: el cliente ya no está cargado; queda el nombre. */
  cliente_id: string | null;
  nombre: string;
  contratos: number;
  honorarios: PorMoneda<Pactado>;
  fondos: PorMoneda<Fondos>;
}

interface ContratoEnCuenta {
  id: string;
  numero: string;
  titulo: string;
  estado: 'vigente' | 'cerrado';
  moneda: Moneda;
  clientes: { id: string | null; nombre: string }[];
  total: number;
  pagado: number;
  saldo: number;
  vencido: number;
  espera_resultado: boolean;
  proxima: { concepto: string; vencimiento: string | null; saldo: number } | null;
}

export interface CuentaCliente {
  cliente_id: string;
  nombre: string;
  solo_de_oficio: boolean;
  contratos: ContratoEnCuenta[];
  honorarios: PorMoneda<Pactado>;
  sin_contrato: PorMoneda<TotalesPeriodo>;
  fondos: PorMoneda<Fondos>;
  renglones: Renglon[];
}

export interface NuevoMovimiento {
  clase: Clase;
  fecha: string;
  monto: number;
  moneda: 'ARS' | 'USD';
  cliente_id?: string;
  expediente_id?: string;
  categoria?: string;
  detalle?: string;
  medio?: string;
  comprobante?: string;
}

const post = (cuerpo: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(cuerpo) });
const id = encodeURIComponent;

export const api = {
  mes: (mes: string) => pedido<MesContable>(`/contabilidad/mes?mes=${mes}`),
  cuentas: () => pedido<CuentaResumida[]>('/contabilidad/clientes'),
  cuenta: (clienteId: string) => pedido<CuentaCliente>(`/contabilidad/clientes/${id(clienteId)}`),
  registrar: (m: NuevoMovimiento) => pedido<{ id: string }>('/contabilidad/movimientos', post(m)),
  anular: (movimientoId: string, motivo: string) => pedido<{ id: string }>(`/contabilidad/movimientos/${id(movimientoId)}/anular`, post({ motivo })),
  oficio: () => pedido<HonorariosDeOficio>('/contabilidad/oficio'),
  cargarOficio: (expedienteId: string, d: DatosOficio) => pedido<{ id: string }>('/contabilidad/oficio', post({ expediente_id: expedienteId, ...d })),
  corregirOficio: (honorarioId: string, d: DatosOficio) => pedido<{ id: string }>(`/contabilidad/oficio/${id(honorarioId)}`, { method: 'PUT', body: JSON.stringify(d) }),
  cobrarOficio: (honorarioId: string, d: { fecha: string; monto: number; retenciones: number; medio: string; comprobante?: string }) => pedido<{ id: string }>(`/contabilidad/oficio/${id(honorarioId)}/cobrar`, post(d)),
  anularOficio: (honorarioId: string, motivo: string) => pedido<{ id: string }>(`/contabilidad/oficio/${id(honorarioId)}/anular`, post({ motivo })),
  gastosMensuales: () => pedido<GastoMensual[]>('/contabilidad/recurrentes'),
  crearGastoMensual: (g: { categoria: string; detalle?: string; monto: number; moneda: 'ARS' | 'USD'; medio?: string; dia: number }) => pedido<{ id: string }>('/contabilidad/recurrentes', post(g)),
  cambiarGastoMensual: (gastoId: string, cambios: { monto?: number; dia?: number; activo?: boolean }) =>
    pedido<{ id: string }>(`/contabilidad/recurrentes/${id(gastoId)}`, { method: 'PATCH', body: JSON.stringify(cambios) }),
  confirmarGasto: (gastoId: string, mes: string, monto: number) => pedido<{ id: string }>(`/contabilidad/recurrentes/${id(gastoId)}/confirmar`, post({ mes, monto })),
};
