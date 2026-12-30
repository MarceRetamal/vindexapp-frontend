import type { Clase } from '../api/contabilidad';

export const CLASES: Record<Clase, { texto: string; ayuda: string; ejemplo: string }> = {
  honorario: { texto: 'Honorarios cobrados', ayuda: 'Honorarios sin contrato cargado, por ejemplo una consulta. Si hay contrato, registrá el pago ahí: acá se vería dos veces.', ejemplo: 'Ej.: Consulta' },
  otro_ingreso: { texto: 'Otro ingreso', ayuda: 'Dinero que entra al estudio y no son honorarios de un cliente.', ejemplo: 'Ej.: Dictado de un curso' },
  gasto_estudio: { texto: 'Gasto del estudio', ayuda: 'Lo paga el estudio y baja el resultado del mes. También los gastos de una causa que tomaste a tu cargo.', ejemplo: 'Ej.: Librería' },
  gasto_cliente: { texto: 'Gasto a cargo del cliente', ayuda: 'Lo pagaste vos por el cliente. Queda pendiente de reintegro o se descuenta de su adelanto.', ejemplo: 'Ej.: Tasa de justicia' },
  adelanto: { texto: 'Adelanto para gastos', ayuda: 'Plata que el cliente deja para gastos. No es un ingreso del estudio: queda a su favor.', ejemplo: 'Ej.: Fondos para la pericia' },
  reintegro: { texto: 'Reintegro de gastos', ayuda: 'El cliente te devuelve gastos que pagaste por él.', ejemplo: 'Ej.: Reintegro de la tasa' },
  devolucion: { texto: 'Devolución al cliente', ayuda: 'Le devolvés lo que sobró de un adelanto.', ejemplo: 'Ej.: Sobrante de gastos' },
};

/** "2026-12" → "diciembre 2026". */
export function nombreDelMes(mes: string): string {
  return new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${mes}-15T12:00:00Z`)).replace(' de ', ' ');
}

/** "2026-12", 1 → "2027-01". */
export function moverMes(mes: string, cuantos: number): string {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 + cuantos, 15)).toISOString().slice(0, 7);
}
