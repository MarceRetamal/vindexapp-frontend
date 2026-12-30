import { useEffect, useState } from 'react';
import { Button } from '@/componentes/ui/button';
import { api as clientesApi, type Cliente } from '../../api/cliente';
import { api, type Clase } from '../../api/contabilidad';
import { api as expedientesApi, type Expediente } from '../../api/expedientes';
import { CLASES } from '../../lib/contabilidad';
import { MEDIOS } from '../../lib/contratos';
import { hoyEnArgentina } from '../../lib/fechas';
import { ErrorBanner } from '../ErrorBanner';
import { Elegir, Monto, Seccion, Texto, botonPrincipal, botonSecundario } from '../contratos/campos';

const DE_CLIENTE: Clase[] = ['honorario', 'gasto_cliente', 'adelanto', 'reintegro', 'devolucion'];
const TODAS: Clase[] = ['gasto_estudio', 'honorario', 'otro_ingreso', 'gasto_cliente', 'adelanto', 'reintegro', 'devolucion'];

/** Carga de un movimiento. Con `clienteId` (ficha del cliente) solo ofrece lo que es parte de su cuenta. */
export function FormMovimiento({ clienteId, onGuardado, onCerrar }: { clienteId?: string; onGuardado: () => void; onCerrar: () => void }) {
  const clases = clienteId ? DE_CLIENTE : TODAS;
  const [clase, setClase] = useState<Clase>(clases[0] ?? 'honorario');
  const [fecha, setFecha] = useState(hoyEnArgentina());
  const [monto, setMonto] = useState(0);
  const [moneda, setMoneda] = useState<'ARS' | 'USD'>('ARS');
  const [categoria, setCategoria] = useState('');
  const [medio, setMedio] = useState('transferencia');
  const [comprobante, setComprobante] = useState('');
  const [cliente, setCliente] = useState(clienteId ?? '');
  const [expediente, setExpediente] = useState('');
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [expedientes, setExpedientes] = useState<Expediente[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const conCliente = DE_CLIENTE.includes(clase);
  const exigeCliente = conCliente && clase !== 'honorario';

  useEffect(() => {
    if (clienteId) return;
    clientesApi.listarClientes().then(setClientes).catch(() => setError('No se pudo cargar la lista de clientes.'));
  }, [clienteId]);

  useEffect(() => {
    let vigente = true;
    setExpediente('');
    setExpedientes([]);
    if (cliente === '') return;
    expedientesApi
      .listarDeCliente(cliente)
      // En las causas de oficio el cliente no lleva cuenta: no se ofrecen.
      .then((lista) => vigente && setExpedientes(lista.filter((e) => e.rol_profesional !== 'deas' && e.rol_profesional !== 'asesor_incapaces')))
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [cliente]);

  async function guardar() {
    setOcupado(true);
    setError(null);
    try {
      await api.registrar({
        clase, fecha, monto, moneda, medio, categoria: categoria.trim() || undefined, comprobante: comprobante.trim() || undefined,
        ...(conCliente && cliente ? { cliente_id: cliente, ...(expediente ? { expediente_id: expediente } : {}) } : {}),
      });
      onGuardado();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar.');
      setOcupado(false);
    }
  }

  return (
    <div className="mb-6">
      <Seccion titulo="Registrar un movimiento" descripcion={CLASES[clase].ayuda}>
        {error && <ErrorBanner message={error} />}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Elegir etiqueta="Qué es" valor={clase} onCambio={setClase} opciones={clases.map((c) => ({ valor: c, texto: CLASES[c].texto }))} />
          <Texto etiqueta="Concepto" valor={categoria} onCambio={setCategoria} placeholder={CLASES[clase].ejemplo} />
          <Monto etiqueta="Importe" moneda={moneda} centavos={monto} onCambio={setMonto} />
          <Elegir etiqueta="Moneda" valor={moneda} onCambio={setMoneda} opciones={[{ valor: 'ARS', texto: 'Pesos' }, { valor: 'USD', texto: 'Dólares' }]} />
          <Texto etiqueta="Fecha" tipo="date" valor={fecha} onCambio={setFecha} />
          <Elegir etiqueta="Medio" valor={medio} onCambio={setMedio} opciones={MEDIOS} />
          <Texto etiqueta="N° de comprobante (opcional)" valor={comprobante} onCambio={setComprobante} />
          {conCliente && !clienteId && (
            <Elegir
              etiqueta={exigeCliente ? 'Cliente' : 'Cliente (opcional)'}
              valor={cliente}
              onCambio={setCliente}
              opciones={[{ valor: '', texto: exigeCliente ? 'Elegí un cliente' : 'Sin cliente' }, ...clientes.map((c) => ({ valor: c.id, texto: `${c.apellido}, ${c.nombre}` }))]}
            />
          )}
          {conCliente && expedientes.length > 0 && (
            <Elegir etiqueta="Expediente (opcional)" valor={expediente} onCambio={setExpediente} opciones={[{ valor: '', texto: 'Sin expediente' }, ...expedientes.map((e) => ({ valor: e.id, texto: e.caratula }))]} />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" className={`${botonPrincipal} h-9`} disabled={ocupado || monto <= 0 || fecha === '' || (exigeCliente && cliente === '')} onClick={() => void guardar()}>
            {ocupado ? 'Registrando…' : 'Registrar'}
          </Button>
          <Button type="button" variant="ghost" className={`${botonSecundario} h-9`} disabled={ocupado} onClick={onCerrar}>
            Cancelar
          </Button>
        </div>
      </Seccion>
    </div>
  );
}
