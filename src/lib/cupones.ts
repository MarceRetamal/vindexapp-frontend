import type { Cupon } from '../api/cupones';
import { pesos } from './contratos';
import { fechaCorta } from './fechas';

export const ESTADO_CUPON: Record<Cupon['estado'], string> = { emitido: 'Sin pagar', vencido: 'Vencido', pagado: 'Pagado', pago_anulado: 'Pago anulado', anulado: 'Anulado' };

/** Texto para mandarle al cliente. Sin carátula ni datos de la causa. */
export function mensajeDelCupon(c: Cupon & { estudio: string }): string {
  const t = c.transferencia;
  return [
    `Hola, te paso los datos para el pago de ${c.concepto.toLowerCase()} (${c.detalle.map((d) => d.concepto).join(', ')}).`,
    '',
    `Importe: ${pesos(c.total)}`,
    `Vence: ${fechaCorta(c.vence_en)}`,
    t.alias && `Alias: ${t.alias}`,
    t.cbu && `CBU: ${t.cbu}`,
    t.titular && `Titular: ${t.titular}`,
    '',
    `Poné ${c.numero} en el concepto y mandame el comprobante. Gracias.`,
    c.estudio,
  ]
    .filter((l) => l !== null)
    .join('\n');
}
