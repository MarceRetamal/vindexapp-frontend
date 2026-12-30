import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../api/cupones';
import type { ContratoDetalle } from '../../api/contratos';
import { importe, pesos } from '../../lib/contratos';
import { fechaCorta, hoyEnArgentina, sumarDias } from '../../lib/fechas';
import { ErrorBanner } from '../ErrorBanner';
import { Elegir, Monto, Seccion, Texto } from '../contratos/campos';
import { Botones, useEnvio } from './envio';

/** Cupón de un contrato: de la cuota impaga más antigua hasta la elegida, que es el orden en que se aplican los pagos. */
export function CuponDeContrato({ contrato, onCerrar }: { contrato: ContratoDetalle; onCerrar: () => void }) {
  const navegar = useNavigate();
  const { moneda } = contrato;
  const impagas = contrato.cuotas.filter((q) => q.saldo > 0);
  const [hasta, setHasta] = useState((impagas.filter((q) => q.vencida).at(-1) ?? impagas[0])?.id ?? '');
  const [cotizacion, setCotizacion] = useState(0);
  // Una cotización envejece: el cupón en otra moneda se propone corto.
  const [vence, setVence] = useState(sumarDias(hoyEnArgentina(), moneda === 'ARS' ? 10 : 2));
  const { error, ocupado, enviar } = useEnvio(() => undefined);

  const incluidas = impagas.slice(0, impagas.findIndex((q) => q.id === hasta) + 1);
  const monto = incluidas.reduce((s, q) => s + q.saldo, 0);
  const total = moneda === 'ARS' ? monto : Math.round((monto * cotizacion) / 100);
  const fuente = contrato.datos.honorarios.tipo_cotizacion;

  return (
    <Seccion titulo="Emitir un cupón" descripcion="Para pagar por transferencia a la cuenta del estudio. Cuando veas el depósito, registrás el pago en Contabilidad, Cupones.">
      {error && <ErrorBanner message={error} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Elegir
          etiqueta="Cobrar hasta"
          className="sm:col-span-2"
          valor={hasta}
          onCambio={setHasta}
          ayuda="Incluye las cuotas anteriores que estén impagas."
          opciones={impagas.map((q) => ({ valor: q.id, texto: `${q.concepto}${q.vencimiento ? ` (${fechaCorta(q.vencimiento)})` : ''} · ${importe(q.saldo, moneda)}` }))}
        />
        {moneda !== 'ARS' && <Monto etiqueta={moneda === 'JUS' ? 'Valor del Jus hoy' : 'Dólar hoy'} centavos={cotizacion} onCambio={setCotizacion} ayuda={moneda === 'USD' && fuente ? `Según el contrato: ${fuente}.` : undefined} />}
        <Texto etiqueta="Vence" tipo="date" valor={vence} onCambio={setVence} ayuda="Hasta 30 días." />
      </div>
      <p className="text-sm tabular-nums text-silver">
        Total a pagar: <strong className="text-white">{pesos(total)}</strong>
        {moneda !== 'ARS' && ` (${importe(monto, moneda)})`}
      </p>
      <Botones
        texto="Emitir"
        ocupado={ocupado}
        deshabilitado={total <= 0 || vence === ''}
        onGuardar={() =>
          void enviar(async () => {
            const { id } = await api.emitir({ contrato_id: contrato.id, hasta_cuota_id: hasta, vence_en: vence, ...(moneda === 'ARS' ? {} : { cotizacion }) });
            navegar(`/contabilidad/cupones/${id}`);
          })
        }
        onCerrar={onCerrar}
      />
    </Seccion>
  );
}

/** Cupón por los gastos que el cliente tiene que reintegrar. */
export function CuponDeGastos({ clienteId, deuda, onCerrar }: { clienteId: string; deuda: number; onCerrar: () => void }) {
  const navegar = useNavigate();
  const [monto, setMonto] = useState(deuda);
  const [detalle, setDetalle] = useState('');
  const [vence, setVence] = useState(sumarDias(hoyEnArgentina(), 10));
  const { error, ocupado, enviar } = useEnvio(() => undefined);
  return (
    <div className="flex flex-col gap-3">
      {error && <ErrorBanner message={error} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Texto etiqueta="Qué gastos" valor={detalle} onCambio={setDetalle} placeholder="Ej.: Tasa de justicia" ayuda="Lo lee el cliente." />
        <Monto etiqueta="Importe" centavos={monto} onCambio={setMonto} />
        <Texto etiqueta="Vence" tipo="date" valor={vence} onCambio={setVence} ayuda="Hasta 30 días." />
      </div>
      <Botones
        texto="Emitir"
        ocupado={ocupado}
        deshabilitado={monto <= 0 || vence === ''}
        onGuardar={() =>
          void enviar(async () => {
            const { id } = await api.emitir({ cliente_id: clienteId, monto, detalle: detalle.trim() || undefined, vence_en: vence });
            navegar(`/contabilidad/cupones/${id}`);
          })
        }
        onCerrar={onCerrar}
      />
    </div>
  );
}
