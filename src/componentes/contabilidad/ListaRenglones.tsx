import { Link } from 'react-router';
import { api, type Renglon } from '../../api/contabilidad';
import { api as contratosApi } from '../../api/contratos';
import { CLASES } from '../../lib/contabilidad';
import { importe } from '../../lib/contratos';
import { fechaCorta } from '../../lib/fechas';
import { BotonAnular } from './BotonAnular';

/** Renglones del libro. `conCliente` se apaga en la ficha del cliente, donde sería repetir su nombre. */
export function ListaRenglones({ renglones, alCambiar, conCliente = true }: { renglones: Renglon[]; alCambiar: () => void; conCliente?: boolean }) {
  return (
    <ul className="flex flex-col gap-2">
      {renglones.map((r) => {
        const anulado = r.anulado_en !== null;
        const contexto = [CLASES[r.clase].texto !== r.concepto && CLASES[r.clase].texto, r.medio, r.detalle, r.expediente_caratula].filter(Boolean).join(' · ');
        return (
          <li key={`${r.origen}-${r.id}`} className={`superficie flex flex-wrap items-center gap-x-4 gap-y-2 p-3.5 ${anulado ? 'opacity-60' : ''}`}>
            <span className="w-20 shrink-0 text-xs tabular-nums text-text-gray-light">{fechaCorta(r.fecha)}</span>
            <div className="min-w-0 flex-1 basis-52">
              <p className="break-words text-[15px] font-bold text-white">
                {r.contrato_id ? <Link to={`/contratos/${r.contrato_id}`} className="underline-offset-4 hover:underline">{r.concepto}</Link> : r.concepto}
                {conCliente && r.cliente_nombre && (
                  <span className="font-normal text-silver">
                    {' · '}
                    {r.cliente_id ? <Link to={`/clientes/${r.cliente_id}`} className="underline-offset-4 hover:underline">{r.cliente_nombre}</Link> : r.cliente_nombre}
                  </span>
                )}
              </p>
              <p className="break-words text-xs text-text-gray-light">{contexto}</p>
              {anulado && <p className="text-xs text-warning">Anulado: {r.anulado_motivo}</p>}
            </div>
            <span className={`ml-auto whitespace-nowrap text-[15px] tabular-nums ${anulado ? 'text-text-gray-light line-through' : r.tipo === 'ingreso' ? 'text-success' : 'text-white'}`}>
              {r.tipo === 'ingreso' ? '+' : '−'} {importe(r.monto, r.moneda)}
            </span>
            {!anulado && r.origen !== 'cupon' && (
              <BotonAnular
                descripcion={`${r.concepto} (${importe(r.monto, r.moneda)})`}
                anular={(motivo) => (r.contrato_id ? contratosApi.anularPago(r.contrato_id, r.id, motivo) : r.origen === 'oficio' ? api.anularOficio(r.id, motivo) : api.anular(r.id, motivo))}
                alAnular={alCambiar}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
