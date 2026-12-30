import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/componentes/ui/button';
import { api, type GastoMensual } from '../../api/contabilidad';
import { MEDIOS, importe } from '../../lib/contratos';
import { nombreDelMes } from '../../lib/contabilidad';
import { ErrorBanner } from '../ErrorBanner';
import { Elegir, Monto, Seccion, Texto, botonPrincipal, botonSecundario } from '../contratos/campos';

/** Gastos que se repiten todos los meses: se cargan una vez y cada mes hay que confirmarlos. */
export function GastosMensuales({ alCambiar }: { alCambiar: () => void }) {
  const [gastos, setGastos] = useState<GastoMensual[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [categoria, setCategoria] = useState('');
  const [monto, setMonto] = useState(0);
  const [moneda, setMoneda] = useState<'ARS' | 'USD'>('ARS');
  const [dia, setDia] = useState('5');
  const [medio, setMedio] = useState('transferencia');

  const cargar = useCallback(async () => {
    try {
      setGastos(await api.gastosMensuales());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los gastos mensuales.');
    }
  }, []);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function hacer(accion: () => Promise<unknown>) {
    setOcupado(true);
    setError(null);
    try {
      await accion();
      await cargar();
      alCambiar();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function agregar() {
    if (await hacer(() => api.crearGastoMensual({ categoria: categoria.trim(), monto, moneda, medio, dia: Number(dia) }))) {
      setCategoria('');
      setMonto(0);
    }
  }

  return (
    <Seccion titulo="Gastos que se repiten cada mes" descripcion="Alquiler, matrícula, Caja, servicios. Los cargás una vez y todos los meses te aparecen para confirmar, con el importe que corresponda ese mes.">
      {error && <ErrorBanner message={error} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_6rem_1fr_auto] lg:items-end">
        <Texto etiqueta="Concepto" valor={categoria} onCambio={setCategoria} placeholder="Ej.: Alquiler" />
        <Monto etiqueta="Importe" moneda={moneda} centavos={monto} onCambio={setMonto} />
        <Elegir etiqueta="Moneda" valor={moneda} onCambio={setMoneda} opciones={[{ valor: 'ARS', texto: 'Pesos' }, { valor: 'USD', texto: 'Dólares' }]} />
        <Elegir etiqueta="Día" valor={dia} onCambio={setDia} opciones={Array.from({ length: 28 }, (_, i) => ({ valor: String(i + 1), texto: String(i + 1) }))} />
        <Elegir etiqueta="Medio" valor={medio} onCambio={setMedio} opciones={MEDIOS} />
        <Button type="button" className={`${botonPrincipal} h-9`} disabled={ocupado || categoria.trim() === '' || monto <= 0} onClick={() => void agregar()}>
          Agregar
        </Button>
      </div>
      {gastos?.length === 0 && <p className="text-sm text-text-gray-light">Todavía no cargaste ninguno.</p>}
      <ul className="flex flex-col gap-2">
        {gastos?.map((g) => (
          <li key={g.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-sharp border border-line p-3 text-sm ${g.activo ? '' : 'opacity-60'}`}>
            <div className="min-w-0">
              <p className="font-bold text-white">{g.categoria}</p>
              <p className="text-xs text-text-gray-light">
                Día {g.dia} de cada mes · desde {nombreDelMes(g.desde)}
                {g.activo ? '' : ' · dado de baja'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="tabular-nums text-white">{importe(g.monto, g.moneda)}</span>
              <Button type="button" variant="ghost" size="sm" className={botonSecundario} disabled={ocupado} onClick={() => void hacer(() => api.cambiarGastoMensual(g.id, { activo: !g.activo }))}>
                {g.activo ? 'Dar de baja' : 'Reactivar'}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Seccion>
  );
}
