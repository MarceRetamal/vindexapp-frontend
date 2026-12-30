import type { Cupon, PagoARevisar } from '../api/cupones';
import { pesos } from './contratos';
import { fechaCorta } from './fechas';

export const ESTADO_CUPON: Record<Cupon['estado'], string> = { emitido: 'Sin pagar', vencido: 'Vencido', pagado: 'Pagado', pago_anulado: 'Pago anulado', anulado: 'Anulado' };

/** Con cuánto hay que pagar para que, descontada la comisión con su IVA, quede la base. Misma cuenta que la API (`totalConCosto`). */
export function totalConCosto(base: number, comisionBp: number): number {
  if (comisionBp === 0) return base;
  const escala = 100_000_000n;
  const divisor = (escala - BigInt(comisionBp) * 12_100n) * 100n;
  return Number((BigInt(base) * escala + divisor - 1n) / divisor) * 100;
}

export const porcentaje = (bp: number) => `${(bp / 100).toLocaleString('es-AR', { maximumFractionDigits: 2 })} %`;

export const MOTIVO_REVISION: Record<PagoARevisar['motivo'], string> = {
  importe: 'Pagó un importe distinto del cupón. No se registró: cargalo en el contrato o devolvelo desde Mercado Pago.',
  cupon_anulado: 'Pagó un cupón que ya estaba anulado. No se registró: cargalo en el contrato o devolvelo desde Mercado Pago.',
  repetido: 'Pagó un cupón que ya estaba pagado. No se registró: cargalo en el contrato como otro pago o devolvelo desde Mercado Pago.',
  devolucion_parcial: 'Hubo una devolución parcial. El sistema no la descuenta sola: anulá el pago y cargá lo que quedó.',
  disputa: 'Hay un contracargo: la tarjeta desconoció el pago. El pago sigue registrado. Respondelo desde tu cuenta de Mercado Pago.',
  devuelto: 'El dinero volvió al cliente. El pago quedó anulado y la deuda, impaga.',
  recuperado: 'Mercado Pago te devolvió un pago que estaba anulado. Volvé a cargarlo en el contrato.',
};

/** Texto para mandarle al cliente. Sin carátula ni datos de la causa. */
export function mensajeDelCupon(c: Cupon & { estudio: string }): string {
  const t = c.transferencia;
  const transferencia = t.alias || t.cbu;
  const mp = c.mercado_pago?.enlace_cerrado ? null : c.mercado_pago;
  return [
    `Hola, te paso los datos para el pago de ${c.concepto.toLowerCase()} (${c.detalle.map((d) => d.concepto).join(', ')}).`,
    '',
    `Importe: ${pesos(c.total)}${c.costo_cobro > 0 ? ` (incluye ${pesos(c.costo_cobro)} de costo de cobro)` : ''}`,
    `Vence: ${fechaCorta(c.vence_en)}`,
    mp && '',
    mp && 'Con tarjeta, dinero en cuenta, Rapipago o Pago Fácil:',
    mp && mp.enlace,
    transferencia && '',
    transferencia && mp && 'O por transferencia:',
    t.alias && `Alias: ${t.alias}`,
    t.cbu && `CBU: ${t.cbu}`,
    transferencia && t.titular && `Titular: ${t.titular}`,
    transferencia && `Si transferís, poné ${c.numero} en el concepto y mandame el comprobante.`,
    '',
    `Gracias.`,
    c.estudio,
  ]
    .filter((l): l is string => typeof l === 'string')
    .join('\n');
}
