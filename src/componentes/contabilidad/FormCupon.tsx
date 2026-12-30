import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api as clientesApi } from '../../api/cliente';
import { api, type ListaCupones } from '../../api/cupones';
import type { ContratoDetalle } from '../../api/contratos';
import { importe, pesos } from '../../lib/contratos';
import { porcentaje, totalConCosto } from '../../lib/cupones';
import { fechaCorta, hoyEnArgentina, sumarDias } from '../../lib/fechas';
import { ErrorBanner } from '../ErrorBanner';
import { Casilla, Elegir, Monto, Seccion, Texto } from '../contratos/campos';
import { Botones, useEnvio } from './envio';

const ES_CORREO = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/;

/** Con qué se puede cobrar. Mercado Pago va propuesto si la cuenta está conectada, con el correo que figura en la ficha del cliente. */
function useMedios(clienteId: string | null, correoDelContrato = '') {
  const [medios, setMedios] = useState<Pick<ListaCupones, 'mercado_pago' | 'transferencia'> | null>(null);
  const [conEnlace, setConEnlace] = useState(false);
  const [correo, setCorreo] = useState(correoDelContrato);
  useEffect(() => {
    api
      .listar()
      .then((l) => {
        setMedios(l);
        setConEnlace(l.mercado_pago !== null);
      })
      .catch(() => setMedios({ mercado_pago: null, transferencia: null }));
  }, []);
  useEffect(() => {
    if (!clienteId) return;
    clientesApi
      .obtenerCliente(clienteId)
      .then((c) => c.email && setCorreo(c.email))
      .catch(() => undefined);
  }, [clienteId]);
  const listo = medios !== null && (!conEnlace || ES_CORREO.test(correo.trim()));
  return { medios, conEnlace, setConEnlace, correo, setCorreo, listo };
}

function CasillaEnlace({ medios, conEnlace, setConEnlace, correo, setCorreo }: ReturnType<typeof useMedios>) {
  if (!medios) return null;
  if (!medios.mercado_pago) {
    return (
      <p className="text-xs text-text-gray-light">
        Solo por transferencia. Para cobrar también con tarjeta, QR, Rapipago o Pago Fácil, <Link to="/configuracion" className="underline underline-offset-4 hover:text-white">conectá Mercado Pago</Link>.
      </p>
    );
  }
  return (
    <>
      <Casilla valor={conEnlace} onCambio={setConEnlace} ayuda={medios.transferencia ? 'La transferencia sigue disponible, por el mismo importe.' : 'Falta cargar el alias o el CBU: el cupón sale solo con Mercado Pago.'}>
        Incluir enlace y QR de Mercado Pago
      </Casilla>
      {conEnlace && (
        <Texto
          etiqueta="Correo del cliente"
          tipo="email"
          className="max-w-md"
          valor={correo}
          onCambio={setCorreo}
          ayuda="Al emitir se le envía a Mercado Pago, que lo exige. No se le mandan el nombre, el DNI ni la carátula."
        />
      )}
    </>
  );
}

/** Cupón de un contrato: de la cuota impaga más antigua hasta la elegida, que es el orden en que se aplican los pagos. */
export function CuponDeContrato({ contrato, onCerrar }: { contrato: ContratoDetalle; onCerrar: () => void }) {
  const navegar = useNavigate();
  const { moneda } = contrato;
  const impagas = contrato.cuotas.filter((q) => q.saldo > 0);
  const [hasta, setHasta] = useState((impagas.filter((q) => q.vencida).at(-1) ?? impagas[0])?.id ?? '');
  const [cotizacion, setCotizacion] = useState(0);
  // Una cotización envejece: el cupón en otra moneda se propone corto.
  const [vence, setVence] = useState(sumarDias(hoyEnArgentina(), moneda === 'ARS' ? 10 : 2));
  const cobro = useMedios(contrato.datos.clientes[0]?.cliente_id ?? null, contrato.datos.clientes[0]?.email);
  const { error, ocupado, enviar } = useEnvio(() => undefined);

  const incluidas = impagas.slice(0, impagas.findIndex((q) => q.id === hasta) + 1);
  const monto = incluidas.reduce((s, q) => s + q.saldo, 0);
  const base = moneda === 'ARS' ? monto : Math.round((monto * cotizacion) / 100);
  const mp = cobro.conEnlace ? cobro.medios?.mercado_pago : null;
  const acepta = contrato.datos.clausulas.costo_cobro || contrato.costo_cobro_aceptado_en !== null;
  const total = mp && acepta && Number.isSafeInteger(base) ? totalConCosto(base, mp.comision_bp) : base;
  const fuente = contrato.datos.honorarios.tipo_cotizacion;

  return (
    <Seccion titulo="Emitir un cupón" descripcion="Con Mercado Pago el pago se registra solo. Por transferencia, lo registrás vos en Contabilidad, Cupones, cuando veas el depósito.">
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
      <CasillaEnlace {...cobro} />
      <p className="text-sm tabular-nums text-silver">
        Total a pagar: <strong className="text-white">{pesos(total)}</strong>
        {moneda !== 'ARS' && ` (${importe(monto, moneda)})`}
        {total > base && `, con ${pesos(total - base)} de costo de cobro`}
      </p>
      {mp && !acepta && base > 0 && (
        <p className="text-xs text-warning">
          El cliente no aceptó pagar el costo de cobro: la comisión ({porcentaje(mp.comision_bp)} más IVA) queda a cargo del estudio. Si la aceptó después de firmar, anotalo en el contrato con el botón Costo de cobro.
        </p>
      )}
      <Botones
        texto="Emitir"
        ocupado={ocupado}
        deshabilitado={total <= 0 || vence === '' || !cobro.listo}
        onGuardar={() =>
          void enviar(async () => {
            const { id } = await api.emitir({ contrato_id: contrato.id, hasta_cuota_id: hasta, vence_en: vence, mercado_pago: cobro.conEnlace, correo: cobro.conEnlace ? cobro.correo.trim() : undefined, ...(moneda === 'ARS' ? {} : { cotizacion }) });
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
  const cobro = useMedios(clienteId);
  const { error, ocupado, enviar } = useEnvio(() => undefined);
  return (
    <div className="flex flex-col gap-3">
      {error && <ErrorBanner message={error} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Texto etiqueta="Qué gastos" valor={detalle} onCambio={setDetalle} placeholder="Ej.: Tasa de justicia" ayuda="Lo lee el cliente." />
        <Monto etiqueta="Importe" centavos={monto} onCambio={setMonto} />
        <Texto etiqueta="Vence" tipo="date" valor={vence} onCambio={setVence} ayuda="Hasta 30 días." />
      </div>
      <CasillaEnlace {...cobro} />
      {cobro.conEnlace && cobro.medios?.mercado_pago && <p className="text-xs text-text-gray-light">En un reintegro de gastos la comisión ({porcentaje(cobro.medios.mercado_pago.comision_bp)} más IVA) queda a cargo del estudio.</p>}
      <Botones
        texto="Emitir"
        ocupado={ocupado}
        deshabilitado={monto <= 0 || vence === '' || !cobro.listo}
        onGuardar={() =>
          void enviar(async () => {
            const { id } = await api.emitir({ cliente_id: clienteId, monto, detalle: detalle.trim() || undefined, vence_en: vence, mercado_pago: cobro.conEnlace, correo: cobro.conEnlace ? cobro.correo.trim() : undefined });
            navegar(`/contabilidad/cupones/${id}`);
          })
        }
        onCerrar={onCerrar}
      />
    </div>
  );
}
