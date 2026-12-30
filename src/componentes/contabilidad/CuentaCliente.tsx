import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/componentes/ui/button';
import { api, type CuentaCliente as Cuenta } from '../../api/contabilidad';
import type { Moneda } from '../../api/contratos';
import { sesionActual } from '../../api/whoami';
import { MONEDAS, NOMBRE_MONEDA, importe } from '../../lib/contratos';
import { fechaCorta } from '../../lib/fechas';
import { ErrorBanner } from '../ErrorBanner';
import { Seccion, botonSecundario } from '../contratos/campos';
import { CuponDeGastos } from './FormCupon';
import { FormMovimiento } from './FormMovimiento';
import { ListaRenglones } from './ListaRenglones';

const VISIBLES = 6;

/** Cuenta del cliente en su ficha: lo pactado, lo pagado, lo que debe, y aparte el dinero para gastos. Solo la ve el titular. */
export function CuentaCliente({ clienteId }: { clienteId: string }) {
  const esTitular = sesionActual().usuario?.rol === 'titular';
  const [cuenta, setCuenta] = useState<Cuenta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [todos, setTodos] = useState(false);
  const [cupon, setCupon] = useState(false);

  const cargar = useCallback(() => {
    if (!esTitular) return;
    api
      .cuenta(clienteId)
      .then((c) => {
        setCuenta(c);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, [clienteId, esTitular]);
  useEffect(cargar, [cargar]);

  if (!esTitular || cuenta?.solo_de_oficio) return null;
  if (error) return <ErrorBanner message={`No se pudo cargar la cuenta: ${error}`} />;
  if (!cuenta) return null;

  const monedas = MONEDAS.filter((m) => cuenta.honorarios[m] ?? cuenta.sin_contrato[m]);
  const conFondos = MONEDAS.filter((m) => cuenta.fondos[m]);
  const vacia = monedas.length === 0 && cuenta.contratos.length === 0 && cuenta.renglones.length === 0;

  return (
    <Seccion
      titulo="Cuenta"
      derecha={
        !cargando && (
          <Button type="button" variant="ghost" size="sm" className={botonSecundario} onClick={() => setCargando(true)}>
            Registrar movimiento
          </Button>
        )
      }
    >
      {cargando && (
        <FormMovimiento
          clienteId={clienteId}
          onCerrar={() => setCargando(false)}
          onGuardado={() => {
            setCargando(false);
            cargar();
          }}
        />
      )}
      {vacia && <p className="text-sm text-text-gray-light">Todavía no hay nada pactado ni cobrado. Lo que se acuerde en un contrato aparece acá solo.</p>}

      {monedas.map((m) => (
        <Honorarios key={m} moneda={m} cuenta={cuenta} titulo={monedas.length > 1 ? `Honorarios en ${NOMBRE_MONEDA[m]}` : 'Honorarios'} />
      ))}

      {conFondos.map((m) => {
        const f = cuenta.fondos[m]!;
        return (
          <div key={m} className="rounded-sharp border border-line p-4">
            <p className="text-sm font-bold text-white">Gastos{conFondos.length > 1 || m !== 'ARS' ? ` en ${NOMBRE_MONEDA[m]}` : ''}</p>
            <p className={`mt-1 text-sm ${f.saldo < 0 ? 'text-warning' : 'text-silver'}`}>
              {f.saldo > 0 ? `Tiene ${importe(f.saldo, m)} a su favor.` : f.saldo < 0 ? `Debe reintegrar ${importe(-f.saldo, m)}.` : 'Está saldado.'}
            </p>
            <p className="mt-1 text-xs tabular-nums text-text-gray-light">
              {[
                f.adelantos > 0 && `Adelantó ${importe(f.adelantos, m)}`,
                f.gastos > 0 && `gastos por ${importe(f.gastos, m)}`,
                f.reintegros > 0 && `reintegró ${importe(f.reintegros, m)}`,
                f.devoluciones > 0 && `se le devolvieron ${importe(f.devoluciones, m)}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {m === 'ARS' && f.saldo < 0 && (
              <div className="mt-3">
                {cupon ? (
                  <CuponDeGastos clienteId={clienteId} deuda={-f.saldo} onCerrar={() => setCupon(false)} />
                ) : (
                  <Button type="button" variant="ghost" size="sm" className={botonSecundario} onClick={() => setCupon(true)}>
                    Emitir cupón
                  </Button>
                )}
              </div>
            )}
          </div>
        );
      })}

      {cuenta.contratos.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {cuenta.contratos.map((k) => (
            <li key={k.id} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 text-sm">
              <Link to={`/contratos/${k.id}`} className="text-silver underline-offset-4 hover:text-white hover:underline">
                Contrato {k.numero}
                {k.estado === 'cerrado' ? ' (cerrado)' : ''}
                {k.clientes.length > 1 ? ' · compartido con otro cliente' : ''}
              </Link>
              <span className={`text-xs tabular-nums ${k.vencido > 0 ? 'text-warning' : 'text-text-gray-light'}`}>
                {k.espera_resultado
                  ? 'Espera el resultado del juicio'
                  : k.saldo === 0
                    ? 'Pagado'
                    : k.vencido > 0
                      ? `Vencido ${importe(k.vencido, k.moneda)}`
                      : k.proxima?.vencimiento
                        ? `Próximo: ${importe(k.proxima.saldo, k.moneda)} el ${fechaCorta(k.proxima.vencimiento)}`
                        : `Saldo ${importe(k.saldo, k.moneda)}`}
              </span>
            </li>
          ))}
        </ul>
      )}

      {cuenta.renglones.length > 0 && (
        <div>
          <p className="mb-2 text-xs text-text-gray-light">Movimientos</p>
          <ListaRenglones renglones={todos ? cuenta.renglones : cuenta.renglones.slice(0, VISIBLES)} alCambiar={cargar} conCliente={false} />
          {cuenta.renglones.length > VISIBLES && (
            <button type="button" className="mt-2 text-xs text-silver underline-offset-4 hover:underline" onClick={() => setTodos(!todos)}>
              {todos ? 'Ver menos' : `Ver los ${String(cuenta.renglones.length)}`}
            </button>
          )}
        </div>
      )}
    </Seccion>
  );
}

function Honorarios({ moneda, cuenta, titulo }: { moneda: Moneda; cuenta: Cuenta; titulo: string }) {
  const h = cuenta.honorarios[moneda] ?? { pactado: 0, pagado: 0, vencido: 0, por_vencer: 0, saldo: 0 };
  const sinContrato = cuenta.sin_contrato[moneda]?.honorarios ?? 0;
  const celdas: [string, number, string][] = [
    ['Pactado', h.pactado, 'text-white'],
    ['Pagado', h.pagado, h.pagado > 0 ? 'text-success' : 'text-white'],
    ['Vencido', h.vencido, h.vencido > 0 ? 'text-warning' : 'text-white'],
    ['Por vencer', h.por_vencer, 'text-white'],
  ];
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-white">{titulo}</p>
      {h.pactado > 0 && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {celdas.map(([etiqueta, valor, tono]) => (
            <div key={etiqueta} className="min-w-0">
              <dt className="text-xs text-text-gray-light">{etiqueta}</dt>
              <dd className={`mt-0.5 break-words text-[15px] tabular-nums ${tono}`}>{importe(valor, moneda)}</dd>
            </div>
          ))}
        </dl>
      )}
      {sinContrato > 0 && <p className="mt-2 text-xs tabular-nums text-text-gray-light">Además pagó {importe(sinContrato, moneda)} sin contrato.</p>}
    </div>
  );
}
