import type { DatosContrato, Etiqueta, Honorarios, InfoTipo, Moneda, Persona, Profesional } from '../api/contratos';
import { hoyEnArgentina } from './fechas';

const FORMATO_MONTO = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' });

export function pesos(centavos: number): string {
  return FORMATO_MONTO.format(centavos / 100);
}

export const MONEDAS: Moneda[] = ['ARS', 'USD', 'JUS'];
export const NOMBRE_MONEDA: Record<Moneda, string> = { ARS: 'pesos', USD: 'dólares', JUS: 'Jus' };
export const MEDIOS = [
  { valor: 'transferencia', texto: 'Transferencia' }, { valor: 'efectivo', texto: 'Efectivo' }, { valor: 'Mercado Pago', texto: 'Mercado Pago' },
  { valor: 'cheque', texto: 'Cheque' }, { valor: 'giro judicial', texto: 'Giro judicial' }, { valor: 'otro', texto: 'Otro' },
];

/** Centésimos en su moneda: "$ 1.500,00", "US$ 1.500,00", "7,50 Jus". */
export function importe(centesimos: number, moneda: Moneda = 'ARS'): string {
  if (moneda === 'ARS') return pesos(centesimos);
  const numero = new Intl.NumberFormat('es-AR', { minimumFractionDigits: moneda === 'JUS' && centesimos % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 }).format(centesimos / 100);
  return moneda === 'USD' ? `US$ ${numero}` : `${numero} Jus`;
}

/** "1.500.000,50", "350.000" (miles), "1500000.5" o "1500000" → centavos. null si no es un número válido. */
export function aCentavos(texto: string): number | null {
  const limpio = texto.trim().replace(/\s/g, '');
  if (limpio === '') return null;
  // Con coma decimal, o con grupos de tres cifras ("350.000"), los puntos son de miles. Si no, el punto es el decimal.
  const normal = limpio.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(limpio) ? limpio.replace(/\./g, '').replace(',', '.') : limpio;
  const n = Number(normal);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

/** Centavos → texto editable ("1500000.50"); 0 o vacío → "". */
export function aTexto(centavos: number | null | undefined): string {
  return centavos ? (centavos / 100).toFixed(2).replace(/\.00$/, '') : '';
}

export function bpAPorcentaje(bp: number | null | undefined): string {
  return bp ? String(bp / 100).replace('.', ',') : '';
}

export function porcentajeABp(texto: string): number | null {
  const n = Number(texto.trim().replace(',', '.'));
  return texto.trim() !== '' && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

export const TABLEROS: { clave: Etiqueta; titulo: string; detalle: string; tono?: 'alerta' | 'ok' }[] = [
  { clave: 'vigente', titulo: 'Vigentes', detalle: 'contratos firmados en curso' },
  { clave: 'a_cobrar', titulo: 'A cobrar', detalle: 'saldo pendiente' },
  { clave: 'para_intimar', titulo: 'Para intimar', detalle: 'cuotas vencidas impagas', tono: 'alerta' },
  { clave: 'en_ejecucion', titulo: 'En ejecución', detalle: 'juicio de honorarios, saldo' },
  { clave: 'cobrado', titulo: 'Cobrados', detalle: 'cobrado por completo', tono: 'ok' },
  { clave: 'cerrado', titulo: 'Cerrados', detalle: 'finalizados o rescindidos' },
];

export const ETIQUETA_TEXTO: Record<Etiqueta, string> = {
  borrador: 'Borrador',
  vigente: 'Vigente',
  cerrado: 'Cerrado',
  cobrado: 'Cobrado',
  a_cobrar: 'A cobrar',
  para_intimar: 'Para intimar',
  en_ejecucion: 'En ejecución',
  pendiente_resultado: 'Espera resultado',
};

export function personaVacia(): Persona {
  return {
    tipo: 'fisica', nombre: '', apellido: '', razon_social: '', representante: '', dni: '', cuit: '', estado_civil: '', nacionalidad: 'argentina',
    domicilio: '', localidad: '', email: '', telefono: '', caracter: 'por derecho propio', cliente_id: '',
  };
}

function profesionalVacio(): Profesional {
  return {
    nombre: '', apellido: '', titulo: 'abogado', dni: '', cuit: '', matricula: '', colegio: 'Colegio de Abogados del Departamento Judicial de La Plata',
    domicilio_real: '', domicilio_procesal: '', email: '', telefono: '', condicion_iva: '',
  };
}

function honorariosIniciales(info: InfoTipo): Honorarios {
  const modalidad = info.modalidades[0] ?? 'fijo';
  return {
    modalidad, moneda: 'ARS', tipo_cotizacion: '', monto_total: 0, porcentaje_bp: 0, valor_hora: 0, abono_dia_pago: 10, abono_meses: null, preaviso_dias: 30,
    asume_gastos_y_costas: info.id === 'cuota_litis', costas_adicionales: true, monto_estimado_juicio: null, iva: 'no_incluye',
    forma_pago: 'contado', cuotas: [], mora: 'art552', tasa_anual_bp: null, caducidad_plazos: true, transaccion: 'etapas',
    instancias: 'todas', etapas_comprendidas: '', incluye_ejecucion: false, incluye_recursos_extraordinarios: false,
  };
}

export function datosIniciales(info: InfoTipo): DatosContrato {
  return {
    lugar: 'La Plata', fecha: hoyEnArgentina(), clientes: [personaVacia()], profesionales: [profesionalVacio()], obligados_solidarios: [],
    departamento_judicial: 'La Plata', competencia: '', causas: [], objeto: '', honorarios: honorariosIniciales(info),
    clausulas: { autoriza_retencion: true, registro_colegio: true, reconocimiento_firmas: true, datos_personales: true, notificaciones_email: true, notificaciones_whatsapp: false, costo_cobro: info.modalidades[0] !== 'porcentaje', adicionales: [] },
  };
}
