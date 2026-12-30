import { useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Link, useParams } from 'react-router';
import { Button } from '@/componentes/ui/button';
import { api, type Cupon } from '../api/cupones';
import { ErrorBanner } from '../componentes/ErrorBanner';
import { ListSkeleton } from '../componentes/ListSkeleton';
import { botonPrincipal, botonSecundario } from '../componentes/contratos/campos';
import { importe, pesos } from '../lib/contratos';
import { ESTADO_CUPON, mensajeDelCupon, porcentaje } from '../lib/cupones';
import { fechaConDia, fechaCorta } from '../lib/fechas';

/** QR que abre el enlace de pago. Se dibuja acá: el enlace no pasa por ningún otro servicio. */
function Qr({ texto }: { texto: string }) {
  const { lado, trazo } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(texto);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) if (qr.isDark(f, c)) d += `M${c + 4} ${f + 4}h1v1h-1z`;
    return { lado: n + 8, trazo: d };
  }, [texto]);
  return (
    <svg viewBox={`0 0 ${lado} ${lado}`} className="h-44 w-44 shrink-0" role="img" aria-label="Código QR para pagar con Mercado Pago" shapeRendering="crispEdges">
      <rect width={lado} height={lado} fill="#fff" />
      <path d={trazo} fill="#000" />
    </svg>
  );
}

/** El cupón como lo recibe el cliente: hoja en blanco y negro para imprimir o guardar en PDF, y mensaje para copiar. */
export function CuponHoja() {
  const { id = '' } = useParams<{ id: string }>();
  const [c, setC] = useState<(Cupon & { estudio: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    api.obtener(id).then(setC).catch((e: Error) => setError(e.message));
  }, [id]);

  if (!c) return error ? <ErrorBanner message={error} /> : <ListSkeleton rows={6} />;
  const t = c.transferencia;
  const abierto = c.estado === 'emitido';
  const datos = [['Alias', t.alias], ['CBU', t.cbu], ['Titular', t.titular], ['CUIT', t.cuit], ['Banco', t.banco]].filter((d): d is [string, string] => Boolean(d[1]));

  async function copiar(cupon: Cupon & { estudio: string }) {
    try {
      await navigator.clipboard.writeText(mensajeDelCupon(cupon));
      setCopiado(true);
    } catch {
      setError('El navegador no dejó copiar el mensaje.');
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">
          <Link to="/contabilidad" className="hover:text-white">Contabilidad</Link> · {c.numero} · {ESTADO_CUPON[c.estado]}
        </p>
        {abierto && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" className={`${botonPrincipal} h-9`} onClick={() => void copiar(c)}>{copiado ? 'Mensaje copiado' : 'Copiar mensaje'}</Button>
            <Button type="button" variant="ghost" className={`${botonSecundario} h-9`} onClick={() => window.print()}>Imprimir o guardar PDF</Button>
          </div>
        )}
      </div>
      {error && <ErrorBanner message={error} />}
      {abierto && c.mercado_pago?.enlace_cerrado && <p role="alert" className="mb-4 text-sm text-warning">El enlace de Mercado Pago ya no acepta pagos y se quitó de la hoja. Para cobrar por ahí, anulá el cupón y emití otro.</p>}
      {!abierto && <p className="mb-4 text-sm text-warning">{c.estado === 'vencido' ? 'El cupón venció: no se lo mandes al cliente. Anulalo y emití otro.' : 'Este cupón ya no se puede pagar.'}</p>}

      <article className="hoja-imprimible bg-white p-6 text-black sm:p-10" aria-label={`Cupón ${c.numero}`}>
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-black pb-5">
          <div className="min-w-0">
            <p className="break-words text-lg font-black">{c.estudio}</p>
            <p className="text-sm">Cupón de pago</p>
          </div>
          <div className="text-right text-sm tabular-nums">
            <p className="font-bold">{c.numero}</p>
            <p>Emitido el {fechaCorta(c.emitido_en)}</p>
          </div>
        </header>
        {!abierto && <p className="mt-4 border border-black p-2 text-center text-sm font-bold uppercase">{ESTADO_CUPON[c.estado]}</p>}

        <p className="mt-6 text-sm">Cliente</p>
        <p className="break-words text-lg font-bold">{c.cliente_nombre}</p>

        <table className="mt-6 w-full text-left text-sm tabular-nums">
          <caption className="pb-2 text-left font-bold">{c.concepto}</caption>
          <tbody>
            {c.detalle.map((d, i) => (
              <tr key={i} className="border-t border-neutral-300">
                <td className="py-2 pr-4">{d.concepto}{d.vencimiento && <span className="text-neutral-600"> · vencimiento {fechaCorta(d.vencimiento)}</span>}</td>
                <td className="whitespace-nowrap py-2 text-right">{importe(d.monto, c.moneda)}</td>
              </tr>
            ))}
            {c.cotizacion !== null && (
              <tr className="border-t border-neutral-300">
                <td className="py-2 pr-4">Total de {importe(c.monto, c.moneda)} a {pesos(c.cotizacion)} por {c.moneda === 'JUS' ? 'Jus' : 'dólar'}{c.cotizacion_fuente ? ` (${c.cotizacion_fuente})` : ''}</td>
                <td className="whitespace-nowrap py-2 text-right">{pesos(c.total - c.costo_cobro)}</td>
              </tr>
            )}
            {c.costo_cobro > 0 && (
              <tr className="border-t border-neutral-300">
                <td className="py-2 pr-4">Costo de cobro{c.mercado_pago && <span className="text-neutral-600"> · comisión de la plataforma de pagos ({porcentaje(c.mercado_pago.comision_bp)} más IVA), igual para todos los medios</span>}</td>
                <td className="whitespace-nowrap py-2 text-right">{pesos(c.costo_cobro)}</td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-y-2 border-black py-4">
          <div>
            <p className="text-sm">Total a pagar</p>
            <p className="text-3xl font-black tabular-nums">{pesos(c.total)}</p>
          </div>
          <div className="text-sm sm:text-right">
            <p>Vence el</p>
            <p className="font-bold">{fechaConDia(c.vence_en)}</p>
          </div>
        </div>

        {c.mercado_pago && !c.mercado_pago.enlace_cerrado && abierto && (
          <section className="mt-6 flex flex-wrap items-center gap-6 break-inside-avoid">
            <Qr texto={c.mercado_pago.enlace} />
            <div className="min-w-0 flex-1 basis-56 text-sm">
              <h2 className="font-bold">Pago con Mercado Pago</h2>
              <p className="mt-2">Escaneá el código con la cámara del teléfono o abrí el enlace. Se puede pagar con tarjeta, dinero en cuenta, Rapipago o Pago Fácil.</p>
              <a href={c.mercado_pago.enlace} target="_blank" rel="noreferrer" className="mt-2 inline-block font-bold underline underline-offset-4">Abrir el enlace de pago</a>
            </div>
          </section>
        )}
        {(t.alias || t.cbu) && (<>
        <h2 className="mt-6 font-bold">Pago por transferencia</h2>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          {datos.map(([etiqueta, valor]) => (
            <div key={etiqueta} className="contents">
              <dt>{etiqueta}</dt>
              <dd className="break-all font-bold tabular-nums">{valor}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm">Poné {c.numero} en el concepto de la transferencia y mandale el comprobante al estudio.</p>
        </>)}
        {c.cotizacion !== null && <p className="mt-2 text-sm">El importe en pesos vale hasta el vencimiento. Después se calcula con la cotización del día.</p>}
        <p className="mt-6 text-xs text-neutral-600">Este cupón no es un recibo ni una factura.</p>
      </article>
    </div>
  );
}
