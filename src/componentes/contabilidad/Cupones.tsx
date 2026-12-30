import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/componentes/ui/button';
import { api, type Cupon, type ListaCupones } from '../../api/cupones';
import { importe, pesos } from '../../lib/contratos';
import { ESTADO_CUPON } from '../../lib/cupones';
import { fechaCorta, hoyEnArgentina } from '../../lib/fechas';
import { EmptyState } from '../EmptyState';
import { ErrorBanner } from '../ErrorBanner';
import { ListSkeleton } from '../ListSkeleton';
import { Casilla, Monto, Seccion, Texto, botonPrincipal, botonSecundario } from '../contratos/campos';
import { BotonAnular } from './BotonAnular';
import { Botones, useEnvio } from './envio';

const FILTROS = [
  { valor: 'abiertos', texto: 'Sin pagar' },
  { valor: 'cerrados', texto: 'Pagados y anulados' },
] as const;
const estaAbierto = (c: Cupon) => c.estado === 'emitido' || c.estado === 'vencido';

/** Cupones emitidos. Con transferencia, el pago lo confirma el abogado cuando ve el depósito. */
export function Cupones({ alCambiar }: { alCambiar: () => void }) {
  const [datos, setDatos] = useState<ListaCupones | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['valor']>('abiertos');

  const cargar = useCallback(async () => {
    try {
      setDatos(await api.listar());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los cupones.');
    }
  }, []);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  if (!datos) return error ? <ErrorBanner message={error} /> : <ListSkeleton rows={4} />;
  const visibles = datos.cupones.filter((c) => estaAbierto(c) === (filtro === 'abiertos'));
  return (
    <div className="flex flex-col gap-4">
      {error && <ErrorBanner message={error} />}
      {!datos.transferencia && <p className="text-sm text-warning">Para emitir cupones falta cargar el alias o el CBU del estudio en la administración del portal del cliente.</p>}
      <p className="text-xs text-text-gray-light">Se emiten desde la ficha de un contrato, o desde la cuenta del cliente si son gastos a reintegrar.</p>
      <div className="flex gap-2" role="group" aria-label="Qué cupones ver">
        {FILTROS.map((f) => (
          <button
            key={f.valor}
            type="button"
            aria-pressed={filtro === f.valor}
            onClick={() => setFiltro(f.valor)}
            className={`rounded-sharp border px-3 py-1.5 text-xs ${filtro === f.valor ? 'border-silver text-white' : 'border-line text-text-gray-light hover:text-white'}`}
          >
            {f.texto}
          </button>
        ))}
      </div>
      {visibles.length === 0 && <EmptyState message={filtro === 'abiertos' ? 'No hay cupones sin pagar.' : 'Todavía no hay cupones pagados.'} />}
      <ul className="flex flex-col gap-2">
        {visibles.map((c) => (
          <Fila
            key={c.id}
            c={c}
            alCambiar={() => {
              void cargar();
              alCambiar();
            }}
          />
        ))}
      </ul>
    </div>
  );
}

function Fila({ c, alCambiar }: { c: Cupon; alCambiar: () => void }) {
  const [cobrando, setCobrando] = useState(false);
  const abierto = estaAbierto(c);
  return (
    <li className={`superficie p-3.5 ${c.estado === 'anulado' ? 'opacity-60' : ''} ${c.estado === 'vencido' ? 'border-l-2 border-l-warning' : ''}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <p className="break-words text-[15px] font-bold text-white">
            {c.cliente_id ? <Link to={`/clientes/${c.cliente_id}`} className="underline-offset-4 hover:underline">{c.cliente_nombre}</Link> : c.cliente_nombre}
            <span className="text-xs font-normal text-silver"> · {c.numero} · {ESTADO_CUPON[c.estado]}</span>
          </p>
          <p className="break-words text-xs text-silver">
            {c.detalle.map((d) => d.concepto).join(', ')}
            {c.contrato_id && <> · <Link to={`/contratos/${c.contrato_id}`} className="underline-offset-4 hover:underline">Contrato {c.contrato_numero}</Link></>}
          </p>
          <p className="text-xs text-text-gray-light">
            Emitido {fechaCorta(c.emitido_en)} · {c.estado === 'vencido' ? 'venció' : 'vence'} {fechaCorta(c.vence_en)}
            {c.cobrado_en && ` · pagado ${fechaCorta(c.cobrado_en)}`}
          </p>
          {c.otro_pago && <p className="text-xs text-warning">Después de emitirlo se registró otro pago. Si es la misma transferencia, anulá el cupón.</p>}
          {c.estado === 'anulado' && <p className="break-words text-xs text-warning">Anulado: {c.anulado_motivo}</p>}
        </div>
        <div className="ml-auto text-right tabular-nums">
          <p className={`text-[15px] ${c.estado === 'pagado' ? 'text-success' : c.estado === 'anulado' ? 'text-text-gray-light line-through' : 'text-white'}`}>{pesos(c.recibido ?? c.total)}</p>
          {c.moneda !== 'ARS' && <p className="text-xs text-text-gray-light">{importe(c.monto, c.moneda)}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {abierto && <Button type="button" size="sm" className={botonPrincipal} onClick={() => setCobrando(!cobrando)}>Registrar pago</Button>}
          <Link to={`/contabilidad/cupones/${c.id}`} className={`${botonSecundario} inline-flex h-8 items-center px-3 text-[13px]`}>Ver cupón</Link>
          {abierto && <BotonAnular descripcion={`el cupón ${c.numero}`} explicacion="El cupón deja de valer y queda en la lista con el motivo. La deuda no cambia." anular={(motivo) => api.anular(c.id, motivo)} alAnular={alCambiar} />}
        </div>
      </div>
      {cobrando && (
        <div className="mt-3">
          <FormCobro
            c={c}
            onCerrar={() => setCobrando(false)}
            onGuardado={() => {
              setCobrando(false);
              alCambiar();
            }}
          />
        </div>
      )}
    </li>
  );
}

function FormCobro({ c, onGuardado, onCerrar }: { c: Cupon; onGuardado: () => void; onCerrar: () => void }) {
  const [fecha, setFecha] = useState(hoyEnArgentina());
  const [monto, setMonto] = useState(c.total);
  const [comprobante, setComprobante] = useState('');
  const [esOtro, setEsOtro] = useState(false);
  const { error, ocupado, enviar } = useEnvio(onGuardado);
  return (
    <Seccion titulo="Registrar el pago" descripcion={c.origen === 'contrato' ? 'Comprobá antes que la transferencia haya entrado. El pago se carga solo en el contrato.' : 'Comprobá antes que la transferencia haya entrado. El reintegro se carga solo en la cuenta del cliente.'}>
      {error && <ErrorBanner message={error} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Monto etiqueta="Recibido" centavos={monto} onCambio={setMonto} ayuda={monto < c.total ? 'Es menos que el cupón: el resto sigue pendiente.' : undefined} />
        <Texto etiqueta="Fecha del pago" tipo="date" valor={fecha} onCambio={setFecha} />
        <Texto etiqueta="N° de comprobante (opcional)" valor={comprobante} onCambio={setComprobante} />
      </div>
      {c.otro_pago && (
        <Casilla valor={esOtro} onCambio={setEsOtro}>
          Revisé los pagos: esta transferencia es otra y no está registrada
        </Casilla>
      )}
      <Botones
        ocupado={ocupado}
        deshabilitado={monto <= 0 || fecha === '' || (c.otro_pago && !esOtro)}
        onGuardar={() => void enviar(() => api.cobrar(c.id, { fecha, monto, comprobante: comprobante.trim() || undefined, es_otro_pago: esOtro || undefined }))}
        onCerrar={onCerrar}
      />
    </Seccion>
  );
}
