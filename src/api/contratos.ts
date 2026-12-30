import { descargarArchivo, pedido } from './http';

export type TipoContrato =
  | 'honorarios_judicial'
  | 'cuota_litis'
  | 'laboral_previsional_alimentario'
  | 'defensa_penal'
  | 'honorarios_extrajudicial'
  | 'revision_causas'
  | 'mediacion'
  | 'iguala';

/** Unidad en la que se pacta el contrato. Los montos van en centésimos de esa unidad. */
export type Moneda = 'ARS' | 'USD' | 'JUS';

export type Modalidad = 'fijo' | 'porcentaje' | 'abono_mensual' | 'por_hora';

export interface InfoTipo {
  id: TipoContrato;
  nombre: string;
  descripcion: string;
  base_legal: string;
  judicial: boolean;
  modalidades: Modalidad[];
  tope_porcentaje_bp: number | null;
}

export interface Persona {
  tipo: 'fisica' | 'juridica';
  nombre: string;
  apellido: string;
  razon_social: string;
  representante: string;
  dni: string;
  cuit: string;
  estado_civil: string;
  nacionalidad: string;
  domicilio: string;
  localidad: string;
  email: string;
  telefono: string;
  caracter: string;
  cliente_id: string;
}

export interface Profesional {
  nombre: string;
  apellido: string;
  titulo: string;
  dni: string;
  cuit: string;
  matricula: string;
  colegio: string;
  domicilio_real: string;
  domicilio_procesal: string;
  email: string;
  telefono: string;
  condicion_iva: string;
}

export interface Causa {
  caratula: string;
  numero: string;
  organismo: string;
  departamento_judicial: string;
  fuero: string;
  a_iniciar: boolean;
  descripcion: string;
  expediente_id: string;
}

interface CuotaDato {
  concepto: string;
  vencimiento: string | null;
  /** Centavos. */
  monto: number;
}

export interface Honorarios {
  modalidad: Modalidad;
  moneda: Moneda;
  /** En dólares: qué cotización se usa si paga en pesos. */
  tipo_cotizacion: string;
  monto_total: number;
  porcentaje_bp: number;
  valor_hora: number;
  abono_dia_pago: number;
  abono_meses: number | null;
  preaviso_dias: number;
  asume_gastos_y_costas: boolean;
  costas_adicionales: boolean;
  monto_estimado_juicio: number | null;
  iva: 'no_incluye' | 'incluye' | 'exento';
  forma_pago: 'contado' | 'cuotas' | 'por_etapas' | 'a_la_percepcion';
  cuotas: CuotaDato[];
  mora: 'tasa_anual' | 'art552';
  tasa_anual_bp: number | null;
  caducidad_plazos: boolean;
  transaccion: 'etapas' | 'integros';
  instancias: 'todas' | 'primera' | 'etapas';
  etapas_comprendidas: string;
  incluye_ejecucion: boolean;
  incluye_recursos_extraordinarios: boolean;
}

interface Clausulas {
  autoriza_retencion: boolean;
  registro_colegio: boolean;
  reconocimiento_firmas: boolean;
  datos_personales: boolean;
  notificaciones_email: boolean;
  notificaciones_whatsapp: boolean;
  costo_cobro: boolean;
  adicionales: string[];
}

export interface DatosContrato {
  lugar: string;
  fecha: string;
  clientes: Persona[];
  profesionales: Profesional[];
  obligados_solidarios: Persona[];
  departamento_judicial: string;
  competencia: string;
  causas: Causa[];
  objeto: string;
  honorarios: Honorarios;
  clausulas: Clausulas;
}

interface Hallazgo {
  codigo: string;
  mensaje: string;
  campo?: string;
  norma?: string;
}
export interface Validacion {
  errores: Hallazgo[];
  advertencias: Hallazgo[];
}

export type Etiqueta = 'borrador' | 'vigente' | 'cerrado' | 'cobrado' | 'a_cobrar' | 'para_intimar' | 'en_ejecucion' | 'pendiente_resultado';
export type Tablero = Etiqueta | 'todos';

interface ResumenCobranza {
  total: number;
  pagado: number;
  saldo: number;
  vencido: number;
  dias_mora_max: number;
  proxima: { concepto: string; vencimiento: string | null; saldo: number } | null;
}

export interface ContratoResumen {
  id: string;
  numero: string;
  tipo: TipoContrato;
  tipo_nombre: string;
  estado: 'borrador' | 'vigente' | 'cerrado';
  titulo: string;
  fecha_firma: string | null;
  clientes: string[];
  causas: string[];
  modalidad: Modalidad;
  moneda: Moneda;
  porcentaje_bp: number | null;
  monto_total: number;
  resultado_monto: number | null;
  cobranza: ResumenCobranza;
  etiquetas: Etiqueta[];
  intimado_en: string | null;
  ejecucion_desde: string | null;
  cierre_motivo: string | null;
}

interface CuotaConEstado {
  id: string;
  orden: number;
  concepto: string;
  vencimiento: string | null;
  monto: number;
  pagado: number;
  saldo: number;
  vencida: boolean;
  dias_mora: number;
}

interface Pago {
  id: string;
  fecha: string;
  /** Lo que cancela, en la moneda del contrato. */
  monto: number;
  /** Pesos recibidos, si el contrato es en dólares o en Jus. */
  monto_ars: number | null;
  medio: string | null;
  recibo_numero: string | null;
  notas: string | null;
}

export interface ContratoDetalle extends Omit<ContratoResumen, 'cobranza'> {
  /** En la ficha la cobranza trae además lo pagado de más. */
  cobranza: ResumenCobranza & { exceso: number };
  datos: DatosContrato;
  cuotas: CuotaConEstado[];
  pagos: Pago[];
  validacion: Validacion;
  ejecucion_detalle: string | null;
  registro_colegio: string | null;
  /** El cliente aceptó el costo de cobro después de firmar. Si el contrato trae la cláusula, no hace falta. */
  costo_cobro_aceptado_en: string | null;
  costo_cobro_constancia: string | null;
  cierre_fecha: string | null;
}

export type ResumenTableros = Record<Etiqueta, { cantidad: number; monto: number; otras: Partial<Record<'USD' | 'JUS', number>> }>;

const ruta = (id: string) => `/contratos/${encodeURIComponent(id)}`;
const post = (cuerpo: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(cuerpo) });
const patch = (cuerpo: unknown): RequestInit => ({ method: 'PATCH', body: JSON.stringify(cuerpo) });

export const api = {
  tipos: () => pedido<InfoTipo[]>('/contratos/tipos'),
  resumen: () => pedido<ResumenTableros>('/contratos/resumen'),
  listar: (tablero: Tablero = 'todos') => pedido<ContratoResumen[]>(`/contratos?bucket=${tablero}`),
  obtener: (id: string) => pedido<ContratoDetalle>(ruta(id)),
  validar: (tipo: TipoContrato, datos: DatosContrato) => pedido<Validacion>('/contratos/validar', post({ tipo, datos })),
  crear: (tipo: TipoContrato, datos: DatosContrato) => pedido<{ id: string; numero: string }>('/contratos', post({ tipo, datos })),
  editar: (id: string, tipo: TipoContrato, datos: DatosContrato) => pedido<{ id: string }>(ruta(id), patch({ tipo, datos })),
  borrar: (id: string) => pedido<{ id: string }>(ruta(id), { method: 'DELETE' }),
  firmar: (id: string, fecha_firma?: string) => pedido<{ id: string }>(`${ruta(id)}/vigente`, post({ fecha_firma })),
  cerrar: (id: string, motivo: string) => pedido<{ id: string }>(`${ruta(id)}/cerrar`, post({ motivo })),
  reabrir: (id: string) => pedido<{ id: string }>(`${ruta(id)}/reabrir`, post({})),
  pagar: (id: string, pago: { fecha: string; monto: number; monto_ars?: number; medio?: string; recibo_numero?: string; notas?: string }) => pedido<{ id: string }>(`${ruta(id)}/pagos`, post(pago)),
  anularPago: (id: string, pagoId: string, motivo: string) => pedido<{ id: string }>(`${ruta(id)}/pagos/${encodeURIComponent(pagoId)}/anular`, post({ motivo })),
  agregarCuota: (id: string, cuota: { concepto: string; vencimiento?: string | null; monto: number }) => pedido<{ id: string }>(`${ruta(id)}/cuotas`, post(cuota)),
  borrarCuota: (id: string, cuotaId: string) => pedido<{ id: string }>(`${ruta(id)}/cuotas/${encodeURIComponent(cuotaId)}`, { method: 'DELETE' }),
  cargarResultado: (id: string, resultado_monto: number) => pedido<{ honorarios: number }>(`${ruta(id)}/resultado`, patch({ resultado_monto })),
  intimar: (id: string) => pedido<{ intimado_en: string }>(`${ruta(id)}/intimar`, post({})),
  ejecucion: (id: string, desde: string | null, detalle?: string) => pedido<{ id: string }>(`${ruta(id)}/ejecucion`, patch({ desde, detalle })),
  aceptarCosto: (id: string, d: { aceptado_en: string | null; constancia?: string }) => pedido<{ id: string }>(`${ruta(id)}/costo-cobro`, patch(d)),
  registro: (id: string, registro_colegio: string) => pedido<{ id: string }>(`${ruta(id)}/registro`, patch({ registro_colegio })),
  descargarContrato: (id: string, numero: string) => descargarArchivo(`${ruta(id)}/documento`, `Contrato-${numero}.docx`),
  descargarIntimacion: (id: string, numero: string, plazo = 10) => descargarArchivo(`${ruta(id)}/intimacion?plazo=${String(plazo)}`, `Intimacion-${numero}.docx`),
};
