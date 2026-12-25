import { pedirRenuncia } from '../lib/renuncia';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { FolderOpenIcon } from 'lucide-react';
import { api, type Expediente } from '../api/expedientes';
import { api as clientesApi, type Cliente } from '../api/cliente';
import { PageHeader } from '../componentes/PageHeader';
import { BarraDeLista } from '../componentes/BarraDeLista';
import { BloqueIcono, FilaLista } from '../componentes/FilaLista';
import { coincide } from '../lib/texto';
import { EmptyState } from '../componentes/EmptyState';
import { ErrorBanner } from '../componentes/ErrorBanner';
import { ListSkeleton } from '../componentes/ListSkeleton';
import { EstadoBadge } from '../componentes/EstadoBadge';
import { MarcaPortal } from '../componentes/MarcaPortal';
import { Chips } from '../componentes/BarraFiltros';
import { InsigniaRol, SelectorRol } from '../componentes/RolProfesional';
import { InsigniaSinRolProcesal, SelectorRolProcesal } from '../componentes/RolProcesal';
import type { RolProfesional } from '../api/expedientes';
import { useSearchParams } from 'react-router';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';

const campoClases = 'rounded-sharp bg-graphite border-line focus-visible:ring-silver';
const etiquetaClases = 'text-xs text-text-gray-light';

type FiltroEstado = 'vigentes' | 'archivados' | 'todos';
type FiltroRol = 'todos' | 'particular' | 'deas' | 'asesor_incapaces' | 'sin_rol' | 'sin_cliente';

/** Sin rol procesal cargado (vacío o en blanco). */
function sinRol(e: Expediente): boolean {
  return e.rol_profesional !== 'asesor_incapaces' && (e.rol_procesal ?? '').trim() === '';
}

export function Expedientes() {
  const navegar = useNavigate();
  const [expedientes, setExpedientes] = useState<Expediente[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<FiltroEstado>('vigentes');
  const [params, setParams] = useSearchParams();
  const filtroRol = (['particular', 'deas', 'asesor_incapaces', 'sin_rol', 'sin_cliente'].includes(params.get('rol') ?? '') ? params.get('rol') : 'todos') as FiltroRol;
  const sinRolProcesal = params.get('sin_rol_procesal') === '1';
  const setFiltroRol = (v: FiltroRol) => {
    const nuevos = new URLSearchParams(params);
    if (v === 'todos') nuevos.delete('rol');
    else nuevos.set('rol', v);
    setParams(nuevos, { replace: true });
  };
  const setSinRolProcesal = (v: boolean) => {
    const nuevos = new URLSearchParams(params);
    if (v) nuevos.set('sin_rol_procesal', '1');
    else nuevos.delete('sin_rol_procesal');
    setParams(nuevos, { replace: true });
  };

  function cargar() {
    setCargando(true);
    setError(null);
    Promise.all([api.listarExpedientes(), clientesApi.listarClientes()])
      .then(([expedientesCargados, clientesCargados]) => {
        setExpedientes(expedientesCargados);
        setClientes(clientesCargados);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setCargando(false));
  }

  useEffect(cargar, []);

  const vigentes = expedientes.filter((e) => e.estado !== 'Archivado');
  const visibles = useMemo(
    () =>
      expedientes.filter(
        (e) =>
          (filtro === 'todos' || (filtro === 'archivados') === (e.estado === 'Archivado')) &&
          (filtroRol === 'todos' ||
            (filtroRol === 'sin_cliente'
              ? e.cliente_id === null && e.rol_profesional !== 'asesor_incapaces'
              : filtroRol === 'sin_rol'
                ? e.rol_profesional === null
                : e.rol_profesional === filtroRol)) &&
          (!sinRolProcesal || sinRol(e)) &&
          coincide(busqueda, `${e.caratula} ${e.numero ?? ''} ${e.juzgado ?? ''} ${e.fuero ?? ''} ${e.cliente_apellido ?? ''} ${e.cliente_nombre ?? ''}`)
      ),
    [expedientes, filtro, busqueda, filtroRol, sinRolProcesal]
  );

  return (
    <div>
      <PageHeader
        eyebrow="Causas"
        title="Expedientes"
        count={vigentes.length}
        ctaLabel={mostrarFormulario ? 'Cancelar' : '+ Nuevo expediente'}
        onCta={() => setMostrarFormulario((v) => !v)}
      />

      {mostrarFormulario && (
        <FormularioNuevoExpediente
          clientes={clientes}
          // Se abre la ficha del expediente nuevo: ahí aparece la causa del portal con el mismo número, si existe.
          onCreado={(id) => navegar(`/expedientes/${id}`)}
        />
      )}

      {error && <ErrorBanner message={`No se pudo cargar el listado: ${error}`} />}

      {!cargando && expedientes.length > 0 && (
        <BarraDeLista
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          placeholder="Carátula, número, juzgado o cliente"
          etiquetaBusqueda="Buscar un expediente"
          filtro={filtro}
          onFiltro={setFiltro}
          etiquetaFiltro="Estado de los expedientes"
          opciones={[
            { valor: 'vigentes', texto: 'Vigentes', cantidad: vigentes.length },
            { valor: 'archivados', texto: 'Archivados', cantidad: expedientes.length - vigentes.length },
            { valor: 'todos', texto: 'Todos', cantidad: expedientes.length },
          ]}
        />
      )}

      {!cargando && expedientes.length > 0 && (
        <div className="mb-4">
          <Chips
            etiqueta="Rol profesional"
            valor={filtroRol}
            onCambio={setFiltroRol}
            opciones={[
              { valor: 'todos', texto: 'Todos los roles' },
              { valor: 'particular', texto: 'Particular', cantidad: vigentes.filter((e) => e.rol_profesional === 'particular').length },
              { valor: 'deas', texto: 'DEAS', cantidad: vigentes.filter((e) => e.rol_profesional === 'deas').length },
              { valor: 'asesor_incapaces', texto: 'Asesor de incapaces', cantidad: vigentes.filter((e) => e.rol_profesional === 'asesor_incapaces').length },
              { valor: 'sin_rol', texto: 'Sin rol', cantidad: vigentes.filter((e) => e.rol_profesional === null).length },
              { valor: 'sin_cliente', texto: 'Cliente por asignar', cantidad: vigentes.filter((e) => e.cliente_id === null && e.rol_profesional !== 'asesor_incapaces').length },
            ]}
          />
          <div className="mt-2">
            <Chips
              etiqueta="Rol procesal"
              valor={sinRolProcesal ? 'sin' : 'todos'}
              onCambio={(v) => setSinRolProcesal(v === 'sin')}
              opciones={[
                { valor: 'todos', texto: 'Todos' },
                { valor: 'sin', texto: 'Sin rol procesal', cantidad: vigentes.filter(sinRol).length },
              ]}
            />
          </div>
        </div>
      )}

      {cargando ? (
        <ListSkeleton rows={6} />
      ) : expedientes.length === 0 ? (
        <EmptyState message='Todavía no hay expedientes cargados. Usá "Nuevo expediente" para agregar el primero, o vinculá las causas que ya leyó el portal desde la ficha de un cliente.' />
      ) : visibles.length === 0 ? (
        <EmptyState
          message="Ningún expediente coincide con la búsqueda."
          accion={
            <Button variant="ghost" onClick={() => { setBusqueda(''); setFiltro('todos'); }} className="rounded-sharp border border-line text-silver hover:text-white">
              Ver todos los expedientes
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-2">
          {visibles.map((e) => (
            <FilaExpediente key={e.id} expediente={e} onCambiado={cargar} pedirRolProcesal={sinRolProcesal} />
          ))}
        </div>
      )}
    </div>
  );
}

function FilaExpediente({ expediente, onCambiado, pedirRolProcesal }: { expediente: Expediente; onCambiado: () => void; pedirRolProcesal?: boolean }) {
  const [editando, setEditando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const estaDeBaja = expediente.estado === 'Archivado';

  async function guardarRolProcesal(rol: string) {
    setProcesando(true);
    setError(null);
    try {
      await api.editarExpediente(expediente.id, { rol_procesal: rol });
      onCambiado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el rol procesal.');
    } finally {
      setProcesando(false);
    }
  }

  async function darDeBaja() {
    const motivo = window.prompt('Motivo de la baja (opcional):');
    if (motivo === null) return;
    setProcesando(true);
    setError(null);
    try {
      await api.darDeBajaExpediente(expediente.id, motivo || undefined);
      onCambiado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo dar de baja el expediente.');
    } finally {
      setProcesando(false);
    }
  }

  async function renunciar() {
    setProcesando(true);
    setError(null);
    try {
      const r = await pedirRenuncia(expediente.id, expediente.caratula);
      if (r) onCambiado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la renuncia.');
    } finally {
      setProcesando(false);
    }
  }

  async function reactivar() {
    setProcesando(true);
    setError(null);
    try {
      await api.reactivarExpediente(expediente.id);
      onCambiado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo reactivar el expediente.');
    } finally {
      setProcesando(false);
    }
  }

  const detalle = [
    expediente.cliente_id
      ? `${expediente.cliente_apellido ?? ''}, ${expediente.cliente_nombre ?? ''}`
      : expediente.rol_profesional === 'asesor_incapaces'
        ? 'Asesoría de incapaces (ministerio pupilar)'
        : 'Cliente por asignar',
    expediente.numero ? `N° ${expediente.numero}` : null,
    expediente.fuero,
  ].filter(Boolean).join(' · ');

  return (
    <div>
      <FilaLista
        to={`/expedientes/${expediente.id}`}
        inicio={
          <BloqueIcono>
            <FolderOpenIcon className="h-5 w-5" strokeWidth={1.5} />
          </BloqueIcono>
        }
        lateral={
          <>
            <MarcaPortal causas={expediente.causas_portal} pendientes={expediente.novedades_pendientes} />
            <EstadoBadge estado={expediente.renuncia_fecha ? 'Renunció' : expediente.estado} colorMap={{ Activo: 'success', 'En trámite': 'warning', Archivado: 'neutral', Renunció: 'neutral' }} />
          </>
        }
        acciones={
          <>
            <Button variant="ghost" size="sm" disabled={procesando} onClick={() => setEditando((v) => !v)} className="rounded-sharp border border-line text-text-gray-light hover:text-white">
              {editando ? 'Cancelar' : 'Editar'}
            </Button>
            {estaDeBaja ? (
              <Button variant="ghost" size="sm" disabled={procesando} onClick={reactivar} className="rounded-sharp border border-success text-success hover:brightness-125">
                Reactivar
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" disabled={procesando} onClick={darDeBaja} className="rounded-sharp border border-line text-text-gray-light hover:border-warning hover:text-warning">
                  Dar de baja
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={procesando}
                  onClick={() => void renunciar()}
                  title="Ya no intervengo en esta causa: el sistema deja de seguirla"
                  className="rounded-sharp border border-line text-text-gray-light hover:border-warning hover:text-warning"
                >
                  Renuncié
                </Button>
              </>
            )}
          </>
        }
      >
        <div className="flex items-start gap-2">
          <InsigniaRol rol={expediente.rol_profesional} />
          {sinRol(expediente) && <InsigniaSinRolProcesal />}
          <div className="line-clamp-2 text-[15px] font-bold leading-snug text-white">{expediente.caratula}</div>
        </div>
        <div className="mt-0.5 truncate text-xs text-text-gray-light">{detalle}</div>
        {expediente.juzgado && <div className="truncate text-xs text-silver-deep">{expediente.juzgado}</div>}
        {pedirRolProcesal && sinRol(expediente) && (
          <div className="mt-2">
            <p className="mb-1 text-xs text-silver">¿De qué lado estás en esta causa?</p>
            <SelectorRolProcesal valor={null} compacto onCambio={(rol) => void guardarRolProcesal(rol)} deshabilitado={procesando} />
          </div>
        )}
      </FilaLista>

      {error && <div className="pt-2 text-xs text-warning">{error}</div>}

      {editando && (
        <FormularioEditarExpediente
          expediente={expediente}
          onGuardado={() => {
            setEditando(false);
            onCambiado();
          }}
          onCancelar={() => setEditando(false)}
        />
      )}
    </div>
  );
}

function FormularioEditarExpediente({
  expediente,
  onGuardado,
  onCancelar,
}: {
  expediente: Expediente;
  onGuardado: () => void;
  onCancelar: () => void;
}) {
  const [caratula, setCaratula] = useState(expediente.caratula);
  const [numero, setNumero] = useState(expediente.numero ?? '');
  const [fuero, setFuero] = useState(expediente.fuero ?? '');
  const [juzgado, setJuzgado] = useState(expediente.juzgado ?? '');
  const [rolProcesal, setRolProcesal] = useState(expediente.rol_procesal ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await api.editarExpediente(expediente.id, {
        caratula,
        numero: numero || undefined,
        fuero: fuero || undefined,
        juzgado: juzgado || undefined,
        rol_procesal: rolProcesal || undefined,
      });
      onGuardado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar los cambios.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      onSubmit={enviar}
      className="superficie p-5 mb-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
    >
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label htmlFor={`editar-${expediente.id}-caratula`} className={etiquetaClases}>Carátula</label>
        <Input id={`editar-${expediente.id}-caratula`} className={campoClases} value={caratula} onChange={(e) => setCaratula(e.target.value)} required />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`editar-${expediente.id}-numero`} className={etiquetaClases}>Número</label>
        <Input id={`editar-${expediente.id}-numero`} className={campoClases} value={numero} onChange={(e) => setNumero(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`editar-${expediente.id}-fuero`} className={etiquetaClases}>Fuero</label>
        <Input id={`editar-${expediente.id}-fuero`} className={campoClases} value={fuero} onChange={(e) => setFuero(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label htmlFor={`editar-${expediente.id}-juzgado`} className={etiquetaClases}>Juzgado</label>
        <Input id={`editar-${expediente.id}-juzgado`} className={campoClases} value={juzgado} onChange={(e) => setJuzgado(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <span className={etiquetaClases}>De qué lado estás (rol procesal)</span>
        <SelectorRolProcesal valor={rolProcesal || null} onCambio={setRolProcesal} />
      </div>

      {error && <div className="sm:col-span-2 text-warning text-sm">{error}</div>}

      <div className="sm:col-span-2 flex gap-2">
        <Button
          type="submit"
          disabled={enviando}
          className="rounded-sharp bg-gradient-to-br from-silver via-silver-deep to-silver text-structural-black font-bold hover:brightness-110 focus-visible:ring-2 focus-visible:ring-silver disabled:opacity-60"
        >
          {enviando ? 'Guardando…' : 'Guardar cambios'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={onCancelar}
          disabled={enviando}
          className="rounded-sharp border border-line text-text-gray-light hover:text-white"
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function FormularioNuevoExpediente({
  clientes,
  onCreado,
}: {
  clientes: Cliente[];
  onCreado: (id: string) => void;
}) {
  const [clienteId, setClienteId] = useState('');
  const [caratula, setCaratula] = useState('');
  const [numero, setNumero] = useState('');
  const [fuero, setFuero] = useState('');
  const [juzgado, setJuzgado] = useState('');
  const [rol, setRol] = useState<RolProfesional | null>(null);
  const [rolProcesal, setRolProcesal] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const creado = await api.crearExpediente({
        cliente_id: rol === 'asesor_incapaces' ? undefined : clienteId,
        caratula,
        numero: numero || undefined,
        fuero: fuero || undefined,
        juzgado: juzgado || undefined,
        rol_profesional: rol,
        rol_procesal: rol === 'asesor_incapaces' ? undefined : rolProcesal,
      });
      onCreado(creado.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear el expediente.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      onSubmit={enviar}
      className="superficie p-5 mb-6 grid grid-cols-1 sm:grid-cols-2 gap-3"
    >
      {clientes.length === 0 && rol !== 'asesor_incapaces' && (
        <div className="sm:col-span-2">
          <ErrorBanner message="Todavía no hay clientes cargados. Creá uno primero en la sección Clientes." />
        </div>
      )}

      {rol === 'asesor_incapaces' ? (
        <div className="flex flex-col gap-1">
          <span className={etiquetaClases}>Cliente</span>
          <p className="h-8 flex items-center text-sm text-text-gray-light">No aplica: es representación del ministerio pupilar, sin cliente.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <label htmlFor="nuevo-expediente-cliente" className={etiquetaClases}>Cliente</label>
          <select
            id="nuevo-expediente-cliente"
            value={clienteId}
            onChange={(e) => setClienteId(e.target.value)}
            required
            className={`${campoClases} block w-full h-8 px-2.5 text-sm text-white outline-none border`}
          >
            <option value="" disabled>Elegí un cliente</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id} className="bg-graphite text-white">
                {c.apellido}, {c.nombre}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor="nuevo-expediente-caratula" className={etiquetaClases}>Carátula</label>
        <Input id="nuevo-expediente-caratula" className={campoClases} value={caratula} onChange={(e) => setCaratula(e.target.value)} required />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="nuevo-expediente-numero" className={etiquetaClases}>Número</label>
        <Input id="nuevo-expediente-numero" className={campoClases} value={numero} onChange={(e) => setNumero(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="nuevo-expediente-fuero" className={etiquetaClases}>Fuero</label>
        <Input id="nuevo-expediente-fuero" className={campoClases} value={fuero} onChange={(e) => setFuero(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label htmlFor="nuevo-expediente-juzgado" className={etiquetaClases}>Juzgado</label>
        <Input id="nuevo-expediente-juzgado" className={campoClases} value={juzgado} onChange={(e) => setJuzgado(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <span className={etiquetaClases}>Tu rol en el expediente</span>
        <SelectorRol valor={rol} onCambio={setRol} />
      </div>

      {rol !== 'asesor_incapaces' && <div className="flex flex-col gap-1.5 sm:col-span-2">
        <span className={etiquetaClases}>De qué lado estás (rol procesal) — obligatorio</span>
        <SelectorRolProcesal valor={rolProcesal || null} onCambio={setRolProcesal} />
        <span className="text-xs text-text-gray-light">Sin esto el sistema no puede decir si un plazo vence para vos o lo tiene que cumplir la otra parte.</span>
      </div>}

      {error && <div className="sm:col-span-2 text-warning text-sm">{error}</div>}

      <div className="sm:col-span-2">
        <Button
          type="submit"
          disabled={enviando || (rol !== 'asesor_incapaces' && (clientes.length === 0 || rolProcesal === ''))}
          className="rounded-sharp bg-gradient-to-br from-silver via-silver-deep to-silver text-structural-black font-bold hover:brightness-110 focus-visible:ring-2 focus-visible:ring-silver disabled:opacity-60"
        >
          {enviando ? 'Guardando…' : 'Guardar expediente'}
        </Button>
      </div>
    </form>
  );
}
