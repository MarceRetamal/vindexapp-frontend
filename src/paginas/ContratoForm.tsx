import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { PlusIcon, Trash2Icon, TriangleAlertIcon, CheckIcon } from 'lucide-react';
import { api, type Causa, type DatosContrato, type InfoTipo, type Modalidad, type Moneda, type TipoContrato, type Validacion } from '../api/contratos';
import { api as apiClientes, type Cliente } from '../api/cliente';
import { api as apiExpedientes, type Expediente } from '../api/expedientes';
import { api as apiConfiguracion } from '../api/configuracion';
import { sesionActual } from '../api/whoami';
import { datosIniciales, importe } from '../lib/contratos';
import { Button } from '@/componentes/ui/button';
import { ErrorBanner } from '../componentes/ErrorBanner';
import { ListSkeleton } from '../componentes/ListSkeleton';
import { Seccion, Texto, AreaTexto, Elegir, Monto, Porcentaje, Casilla, Campo, campoClases, botonPrincipal, botonSecundario } from '../componentes/contratos/campos';
import { ListaPersonas, ProfesionalCampos, CausaCampos } from '../componentes/contratos/Partes';
import { Input } from '@/componentes/ui/input';

const FUEROS = ['Civil y Comercial', 'Familia', 'Laboral', 'Contencioso Administrativo', 'Penal', 'Paz Letrado', 'Federal', 'Sucesiones'];
const MODALIDAD_TEXTO: Record<Modalidad, string> = {
  fijo: 'Monto fijo',
  porcentaje: 'Porcentaje del resultado',
  abono_mensual: 'Abono mensual',
  por_hora: 'Por hora (solo trabajos extrajudiciales)',
};

/**
 * Alta y edición (borrador) de un contrato. El tipo viene del menú "Alta de contrato". A la derecha, el control legal:
 * lo que haría nulo el contrato (errores, bloquean la firma) y lo que conviene revisar (avisos). Los errores se calculan
 * en el servidor con la Ley 14.967, no acá.
 */
export function ContratoForm() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const [tipos, setTipos] = useState<InfoTipo[]>([]);
  const [tipo, setTipo] = useState<TipoContrato | null>((params.get('tipo') as TipoContrato | null) ?? null);
  const [datos, setDatos] = useState<DatosContrato | null>(null);
  const [numero, setNumero] = useState<string | null>(null);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [expedientes, setExpedientes] = useState<Expediente[]>([]);
  const [validacion, setValidacion] = useState<Validacion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const idActual = useRef<string | undefined>(id);

  const info = useMemo(() => tipos.find((t) => t.id === tipo) ?? null, [tipos, tipo]);

  // Carga inicial: tipos, clientes, expedientes y, si se edita, el borrador.
  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const [t, cl, ex] = await Promise.all([api.tipos(), apiClientes.listarClientes().catch(() => []), apiExpedientes.listarExpedientes().catch(() => [])]);
        if (!vigente) return;
        setTipos(t);
        setClientes(cl);
        setExpedientes(ex.filter((e) => !e.baja));
        if (id) {
          const c = await api.obtener(id);
          if (!vigente) return;
          if (c.estado !== 'borrador') return void navegar(`/contratos/${id}`, { replace: true });
          setTipo(c.tipo);
          setDatos(c.datos);
          setNumero(c.numero);
        } else {
          const elegido = t.find((x) => x.id === params.get('tipo'));
          if (!elegido) return void navegar('/contratos', { replace: true });
          const base = datosIniciales(elegido);
          // El primer profesional sale de la sesión y de los datos del estudio.
          const { usuario } = sesionActual();
          const estudio = await apiConfiguracion.obtenerEstudio().catch(() => null);
          const prof = base.profesionales[0];
          if (prof) {
            prof.nombre = usuario?.nombre ?? '';
            prof.apellido = usuario?.apellido ?? '';
            prof.email = usuario?.email ?? '';
            prof.matricula = estudio?.matricula ?? '';
            prof.domicilio_procesal = estudio?.domicilio_procesal ?? estudio?.domicilio ?? '';
          }
          setDatos(base);
        }
      } catch (e) {
        if (vigente) setError(e instanceof Error ? e.message : 'No se pudo cargar el formulario.');
      } finally {
        if (vigente) setCargando(false);
      }
    })();
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Control legal en vivo (con un respiro para no consultar en cada tecla).
  useEffect(() => {
    if (!tipo || !datos) return;
    const t = setTimeout(() => {
      api.validar(tipo, datos).then(setValidacion).catch(() => undefined);
    }, 500);
    return () => clearTimeout(t);
  }, [tipo, datos]);

  const cambiar = useCallback((cambio: Partial<DatosContrato>) => setDatos((d) => (d ? { ...d, ...cambio } : d)), []);
  const cambiarHonorarios = useCallback((cambio: Partial<DatosContrato['honorarios']>) => setDatos((d) => (d ? { ...d, honorarios: { ...d.honorarios, ...cambio } } : d)), []);
  const cambiarClausulas = useCallback((cambio: Partial<DatosContrato['clausulas']>) => setDatos((d) => (d ? { ...d, clausulas: { ...d.clausulas, ...cambio } } : d)), []);

  /** Guarda el borrador (crea o edita) y devuelve su id. */
  async function guardar(): Promise<string | null> {
    if (!tipo || !datos) return null;
    setGuardando(true);
    setError(null);
    try {
      if (idActual.current) {
        await api.editar(idActual.current, tipo, datos);
        return idActual.current;
      }
      const creado = await api.crear(tipo, datos);
      idActual.current = creado.id;
      setNumero(creado.numero);
      navegar(`/contratos/${creado.id}/editar`, { replace: true });
      return creado.id;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
      return null;
    } finally {
      setGuardando(false);
    }
  }

  async function accion(que: 'guardar' | 'word' | 'firmar') {
    const cid = await guardar();
    if (!cid) return;
    try {
      if (que === 'word') await api.descargarContrato(cid, numero ?? 'borrador');
      if (que === 'firmar') {
        setGuardando(true);
        await api.firmar(cid, datos?.fecha);
        navegar(`/contratos/${cid}`);
        return;
      }
      if (que === 'guardar') navegar(`/contratos/${cid}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar la acción.');
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) return <ListSkeleton rows={6} />;
  if (!datos || !info || !tipo) return error ? <ErrorBanner message={error} /> : null;

  const h = datos.honorarios;
  const hayErrores = (validacion?.errores.length ?? 0) > 0;
  const sumaCuotas = h.cuotas.reduce((s, c) => s + c.monto, 0);

  return (
    <div>
      <div className="mb-6">
        <p className="eyebrow">Contratos{numero ? ` · ${numero}` : ' · Alta'}</p>
        <h1 className="mt-1.5 text-[26px] font-black leading-tight text-white sm:text-[30px]">{info.nombre}</h1>
        <p className="mt-1.5 max-w-3xl text-sm text-silver-deep">{info.descripcion}</p>
        <p className="mt-1 text-xs text-text-gray-light">Base legal: {info.base_legal}.</p>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Seccion titulo="Datos generales y jurisdicción">
            <div className="grid gap-3 sm:grid-cols-2">
              <Texto etiqueta="Lugar de celebración" valor={datos.lugar} onCambio={(v) => cambiar({ lugar: v })} />
              <Texto etiqueta="Fecha del contrato" valor={datos.fecha} onCambio={(v) => cambiar({ fecha: v })} tipo="date" />
              <Texto etiqueta="Departamento judicial (jurisdicción)" valor={datos.departamento_judicial} onCambio={(v) => cambiar({ departamento_judicial: v })} ayuda="Tribunales a los que se someten las partes y Colegio donde se puede registrar." />
              <Texto etiqueta="Competencia (fuero o materia)" valor={datos.competencia} onCambio={(v) => cambiar({ competencia: v })} lista="fueros-contrato" />
              <datalist id="fueros-contrato">
                {FUEROS.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </div>
          </Seccion>

          <Seccion titulo="Clientes" descripcion="Si hay más de un cliente, el contrato los obliga solidariamente entre sí.">
            <ListaPersonas personas={datos.clientes} onCambio={(clientes_) => cambiar({ clientes: clientes_ })} tituloItem="Cliente" clientes={clientes} minimo={1} textoAgregar="Agregar otro cliente" />
          </Seccion>

          <Seccion titulo="Profesionales a cargo">
            {datos.profesionales.map((p, i) => (
              <ProfesionalCampos
                key={i}
                titulo={`Profesional ${String(i + 1)}`}
                valor={p}
                onCambio={(nuevo) => cambiar({ profesionales: datos.profesionales.map((x, j) => (j === i ? nuevo : x)) })}
                onQuitar={datos.profesionales.length > 1 ? () => cambiar({ profesionales: datos.profesionales.filter((_, j) => j !== i) }) : undefined}
              />
            ))}
            <div>
              <Button type="button" variant="ghost" size="sm" className={botonSecundario} onClick={() => cambiar({ profesionales: [...datos.profesionales, { ...datos.profesionales[0]!, nombre: '', apellido: '', dni: '', cuit: '', matricula: '', email: '' }] })}>
                <PlusIcon className="mr-1.5 size-3.5" aria-hidden />
                Agregar otro profesional
              </Button>
            </div>
          </Seccion>

          {info.judicial || info.id === 'revision_causas' ? (
            <Seccion titulo={info.judicial ? 'Causas' : 'Causas a revisar'} descripcion="Cargá una o varias causas. Si todavía no se iniciaron, marcá la casilla y describí qué se va a iniciar.">
              {datos.causas.map((c, i) => (
                <CausaCampos
                  key={i}
                  titulo={`Causa ${String(i + 1)}`}
                  valor={c}
                  expedientes={expedientes}
                  onCambio={(nueva: Causa) => cambiar({ causas: datos.causas.map((x, j) => (j === i ? nueva : x)) })}
                  onQuitar={() => cambiar({ causas: datos.causas.filter((_, j) => j !== i) })}
                />
              ))}
              <div>
                <Button type="button" variant="ghost" size="sm" className={botonSecundario} onClick={() => cambiar({ causas: [...datos.causas, { caratula: '', numero: '', organismo: '', departamento_judicial: datos.departamento_judicial, fuero: datos.competencia, a_iniciar: false, descripcion: '', expediente_id: '' }] })}>
                  <PlusIcon className="mr-1.5 size-3.5" aria-hidden />
                  {datos.causas.length === 0 ? 'Agregar una causa' : 'Agregar otra causa'}
                </Button>
              </div>
            </Seccion>
          ) : null}

          {!info.judicial && (
            <Seccion titulo="Objeto del contrato">
              <AreaTexto
                etiqueta={info.id === 'iguala' ? 'Qué comprende el asesoramiento' : info.id === 'revision_causas' ? 'Alcance de la revisión (opcional)' : info.id === 'mediacion' ? 'Objeto de la mediación' : 'Trabajo o asesoramiento que se contrata'}
                valor={datos.objeto}
                onCambio={(v) => cambiar({ objeto: v })}
                filas={4}
                placeholder="Describí con precisión qué se contrata: cuanto más claro, menos discusión sobre el alcance."
              />
            </Seccion>
          )}

          <Seccion titulo="Honorarios y forma de pago">
            {info.modalidades.length > 1 && (
              <Elegir etiqueta="Modalidad de los honorarios" valor={h.modalidad} onCambio={(v) => cambiarHonorarios(v === 'porcentaje' ? { modalidad: v, moneda: 'ARS' } : { modalidad: v })} opciones={info.modalidades.map((m) => ({ valor: m, texto: MODALIDAD_TEXTO[m] }))} />
            )}

            {h.modalidad !== 'porcentaje' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Elegir
                  etiqueta="Moneda en la que se pacta"
                  valor={h.moneda}
                  onCambio={(v) => cambiarHonorarios({ moneda: v })}
                  opciones={[{ valor: 'ARS', texto: 'Pesos' }, { valor: 'USD', texto: 'Dólares' }, { valor: 'JUS', texto: 'Jus' }]}
                  ayuda={h.moneda === 'JUS' ? 'La deuda se lleva en Jus y se paga en pesos al valor del día.' : undefined}
                />
                {h.moneda === 'USD' && (
                  <Texto etiqueta="Cotización si paga en pesos" valor={h.tipo_cotizacion} onCambio={(v) => cambiarHonorarios({ tipo_cotizacion: v })} placeholder="Ej.: vendedor del Banco de la Nación Argentina" ayuda="Va en el contrato: “según la cotización … del día del efectivo pago”." />
                )}
              </div>
            )}

            {h.modalidad === 'fijo' && (
              <>
                <Monto etiqueta="Honorarios totales" moneda={h.moneda} centavos={h.monto_total} onCambio={(c) => cambiarHonorarios({ monto_total: c })} />
                {info.id === 'honorarios_judicial' && h.moneda === 'ARS' && (
                  <Monto etiqueta="Valor estimado del juicio (opcional)" centavos={h.monto_estimado_juicio} onCambio={(c) => cambiarHonorarios({ monto_estimado_juicio: c > 0 ? c : null })} ayuda="Sirve para controlar el tope: el convenio no puede superar una tercera parte de lo que perciba el cliente (art. 4)." />
                )}
                <Elegir
                  etiqueta="Forma de pago"
                  valor={h.forma_pago}
                  onCambio={(v) => cambiarHonorarios({ forma_pago: v })}
                  opciones={[
                    { valor: 'contado', texto: 'Un solo pago, a la firma' },
                    { valor: 'cuotas', texto: 'En cuotas con fecha' },
                    { valor: 'por_etapas', texto: 'Por etapas del proceso' },
                    { valor: 'a_la_percepcion', texto: 'A la percepción o a la conclusión' },
                  ]}
                />
                {(h.forma_pago === 'cuotas' || h.forma_pago === 'por_etapas') && (
                  <EditorCuotas
                    cuotas={h.cuotas}
                    moneda={h.moneda}
                    total={h.monto_total}
                    suma={sumaCuotas}
                    fechaBase={datos.fecha}
                    etapas={h.forma_pago === 'por_etapas'}
                    onCambio={(cuotas) => cambiarHonorarios({ cuotas })}
                  />
                )}
              </>
            )}

            {h.modalidad === 'porcentaje' && (
              <>
                <Porcentaje
                  etiqueta="Porcentaje sobre el resultado"
                  bp={h.porcentaje_bp}
                  onCambio={(bp) => cambiarHonorarios({ porcentaje_bp: bp })}
                  ayuda={info.tope_porcentaje_bp ? `Máximo: ${String(info.tope_porcentaje_bp / 100)} %. ${info.id === 'cuota_litis' ? 'Hasta el 50 % solo si el profesional asume gastos y costas.' : ''}` : undefined}
                />
                {info.id === 'cuota_litis' && (
                  <Casilla valor={h.asume_gastos_y_costas} onCambio={(v) => cambiarHonorarios({ asume_gastos_y_costas: v })} ayuda="Es lo que hace que sea cuota litis (art. 4). Si no se asumen, es un convenio común con tope de un tercio.">
                    El profesional toma a su cargo los gastos de la actuación procesal y responde por las costas
                  </Casilla>
                )}
              </>
            )}

            {h.modalidad === 'abono_mensual' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Monto etiqueta="Abono mensual" moneda={h.moneda} centavos={h.monto_total} onCambio={(c) => cambiarHonorarios({ monto_total: c })} />
                <Campo etiqueta="Día del mes en que se paga (1 a 28)">{(i) => <Input id={i} type="number" min={1} max={28} className={campoClases} value={h.abono_dia_pago} onChange={(e) => cambiarHonorarios({ abono_dia_pago: Number(e.target.value) })} />}</Campo>
                <Campo etiqueta="Duración en meses" ayuda="Dejalo vacío si no tiene plazo determinado.">{(i) => <Input id={i} type="number" min={1} max={120} className={campoClases} value={h.abono_meses ?? ''} onChange={(e) => cambiarHonorarios({ abono_meses: e.target.value === '' ? null : Number(e.target.value) })} />}</Campo>
                {h.abono_meses === null && <Campo etiqueta="Preaviso para rescindir (días)">{(i) => <Input id={i} type="number" min={0} max={365} className={campoClases} value={h.preaviso_dias} onChange={(e) => cambiarHonorarios({ preaviso_dias: Number(e.target.value) })} />}</Campo>}
              </div>
            )}

            {h.modalidad === 'por_hora' && <Monto etiqueta="Valor de la hora" moneda={h.moneda} centavos={h.valor_hora} onCambio={(c) => cambiarHonorarios({ valor_hora: c })} />}

            <div className="grid gap-3 sm:grid-cols-2">
              <Elegir etiqueta="IVA" valor={h.iva} onCambio={(v) => cambiarHonorarios({ iva: v })} opciones={[{ valor: 'no_incluye', texto: 'No incluido (se suma si corresponde)' }, { valor: 'incluye', texto: 'Incluido en el importe' }, { valor: 'exento', texto: 'No aplica' }]} />
              <Elegir etiqueta="Interés por mora" valor={h.mora} onCambio={(v) => cambiarHonorarios({ mora: v })} opciones={[{ valor: 'art552', texto: 'El del art. 552 del Código Civil y Comercial (art. 54, inc. b, Ley 14.967)' }, { valor: 'tasa_anual', texto: 'Una tasa anual que se pacta' }]} />
              {h.mora === 'tasa_anual' && <Porcentaje etiqueta="Tasa nominal anual" bp={h.tasa_anual_bp} onCambio={(bp) => cambiarHonorarios({ tasa_anual_bp: bp > 0 ? bp : null })} />}
            </div>

            {info.judicial && (
              <div className="flex flex-col gap-3 border-t border-line pt-4">
                <Elegir etiqueta="Alcance de la encomienda" valor={h.instancias} onCambio={(v) => cambiarHonorarios({ instancias: v })} opciones={[{ valor: 'todas', texto: 'Todas las etapas e instancias' }, { valor: 'primera', texto: 'Solo la primera instancia' }, { valor: 'etapas', texto: 'Solo algunas etapas (las indico)' }]} />
                {h.instancias === 'etapas' && <Texto etiqueta="Etapas comprendidas" valor={h.etapas_comprendidas} onCambio={(v) => cambiarHonorarios({ etapas_comprendidas: v })} placeholder="Ej.: investigación penal preparatoria y juicio" />}
                <Casilla valor={h.incluye_ejecucion} onCambio={(v) => cambiarHonorarios({ incluye_ejecucion: v })}>Incluye la ejecución de la sentencia</Casilla>
                <Casilla valor={h.incluye_recursos_extraordinarios} onCambio={(v) => cambiarHonorarios({ incluye_recursos_extraordinarios: v })}>Incluye los recursos extraordinarios (SCBA y CSJN)</Casilla>
                {h.modalidad === 'fijo' && (
                  <Elegir
                    etiqueta="Si el cliente transa o no sigue sin el profesional"
                    valor={h.transaccion}
                    onCambio={(v) => cambiarHonorarios({ transaccion: v })}
                    opciones={[{ valor: 'etapas', texto: 'Se devengan las etapas cumplidas (más conservador)' }, { valor: 'integros', texto: 'Se devenga la totalidad de los honorarios' }]}
                  />
                )}
              </div>
            )}
            {h.modalidad !== 'abono_mensual' && h.modalidad !== 'por_hora' && (
              <Casilla valor={h.costas_adicionales} onCambio={(v) => cambiarHonorarios({ costas_adicionales: v })} ayuda="Los honorarios que se declaren a cargo de la contraparte corresponden al profesional (art. 3). Acá definís si se suman a lo pactado o se imputan a cuenta.">
                Los honorarios a cargo de la contraparte se suman a lo pactado
              </Casilla>
            )}
            {h.modalidad === 'fijo' && h.cuotas.length > 1 && (
              <Casilla valor={h.caducidad_plazos} onCambio={(v) => cambiarHonorarios({ caducidad_plazos: v })}>Si no se paga una cuota, vence el plazo de todas (caducidad de plazos)</Casilla>
            )}
          </Seccion>

          <Seccion titulo="Cláusulas y garantías">
            {(h.modalidad === 'porcentaje') && <Casilla valor={datos.clausulas.autoriza_retencion} onCambio={(v) => cambiarClausulas({ autoriza_retencion: v })}>El cliente autoriza al profesional a cobrar y retener su porcentaje de los giros y pagos</Casilla>}
            <Casilla valor={datos.clausulas.registro_colegio} onCambio={(v) => cambiarClausulas({ registro_colegio: v })} ayuda="El Colegio departamental registra los convenios a pedido de parte (art. 3).">Incluir la cláusula de registración en el Colegio de Abogados</Casilla>
            <Casilla valor={datos.clausulas.reconocimiento_firmas} onCambio={(v) => cambiarClausulas({ reconocimiento_firmas: v })}>Las partes se obligan a reconocer sus firmas</Casilla>
            <Casilla valor={datos.clausulas.datos_personales} onCambio={(v) => cambiarClausulas({ datos_personales: v })}>Secreto profesional y consentimiento para el tratamiento de datos personales (Ley 25.326)</Casilla>
            <Casilla valor={datos.clausulas.notificaciones_email} onCambio={(v) => cambiarClausulas({ notificaciones_email: v })}>El correo electrónico es domicilio válido para notificaciones</Casilla>
            <Casilla valor={datos.clausulas.notificaciones_whatsapp} onCambio={(v) => cambiarClausulas({ notificaciones_whatsapp: v })}>Comunicaciones operativas por WhatsApp (no reemplaza notificaciones fehacientes)</Casilla>
            <Casilla valor={datos.clausulas.costo_cobro} onCambio={(v) => cambiarClausulas({ costo_cobro: v })} ayuda="Es la comisión de la plataforma de pagos más su IVA. Se suma solo si el cupón ofrece Mercado Pago, igual para todos los medios, y se muestra aparte. Un cupón solo por transferencia no la cobra.">El cliente paga el costo de cobro de los cupones</Casilla>

            <div className="border-t border-line pt-4">
              <h3 className="mb-2 text-sm font-bold text-white">Obligados solidarios (garantes o fiadores)</h3>
              <p className="mb-3 text-xs text-text-gray-light">Una persona que responde con su patrimonio si el cliente no paga (por ejemplo, un familiar que paga la defensa penal).</p>
              <ListaPersonas personas={datos.obligados_solidarios} onCambio={(p) => cambiar({ obligados_solidarios: p })} tituloItem="Obligado solidario" textoAgregar="Agregar un obligado solidario" />
            </div>

            <div className="border-t border-line pt-4">
              <h3 className="mb-2 text-sm font-bold text-white">Cláusulas adicionales</h3>
              {datos.clausulas.adicionales.map((c, i) => (
                <div key={i} className="mb-3 flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <AreaTexto etiqueta={`Cláusula adicional ${String(i + 1)}`} valor={c} onCambio={(v) => cambiarClausulas({ adicionales: datos.clausulas.adicionales.map((x, j) => (j === i ? v : x)) })} />
                  </div>
                  <button type="button" className="mt-6 text-text-gray-light hover:text-warning" aria-label={`Quitar la cláusula adicional ${String(i + 1)}`} onClick={() => cambiarClausulas({ adicionales: datos.clausulas.adicionales.filter((_, j) => j !== i) })}>
                    <Trash2Icon className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
              <Button type="button" variant="ghost" size="sm" className={botonSecundario} onClick={() => cambiarClausulas({ adicionales: [...datos.clausulas.adicionales, ''] })}>
                <PlusIcon className="mr-1.5 size-3.5" aria-hidden />
                Agregar una cláusula
              </Button>
            </div>
          </Seccion>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start" aria-label="Control legal">
          <PanelControl validacion={validacion} />
          <div className="mt-4 flex flex-col gap-2">
            <Button type="button" className={`${botonPrincipal} h-10`} disabled={guardando || hayErrores || validacion === null} onClick={() => void accion('firmar')}>
              {guardando ? 'Guardando…' : 'Firmar y dejar vigente'}
            </Button>
            <Button type="button" variant="ghost" className={`${botonSecundario} h-10`} disabled={guardando} onClick={() => void accion('word')}>
              Guardar y descargar Word
            </Button>
            <Button type="button" variant="ghost" className={`${botonSecundario} h-10`} disabled={guardando} onClick={() => void accion('guardar')}>
              Guardar borrador
            </Button>
            <Button type="button" variant="ghost" className="h-9 text-xs text-text-gray-light hover:text-white" disabled={guardando} onClick={() => navegar('/contratos')}>
              Salir sin guardar
            </Button>
            <p className="text-[11px] leading-snug text-text-gray-light">
              "Firmar" deja el contrato vigente y ya no se puede editar: genera las cuotas y empieza el control de cobranza. Imprimí el Word en dos ejemplares, inicialado en cada hoja.
              {h.modalidad === 'fijo' && h.monto_total > 0 ? ` Honorarios: ${importe(h.monto_total, h.moneda)}.` : ''}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function PanelControl({ validacion }: { validacion: Validacion | null }) {
  if (!validacion) return <div className="superficie p-4 text-xs text-text-gray-light">Controlando el contrato…</div>;
  const { errores, advertencias } = validacion;
  return (
    <div className="superficie p-4" aria-live="polite">
      <h2 className="eyebrow text-silver">Control legal</h2>
      {errores.length === 0 ? (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-success">
          <CheckIcon className="size-4" aria-hidden />
          No hay nada que lo haga nulo
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm font-bold text-warning">
            {errores.length} {errores.length === 1 ? 'cosa a corregir' : 'cosas a corregir'} para poder firmar
          </p>
          <ul className="mt-2 flex flex-col gap-2">
            {errores.map((e, i) => (
              <li key={`${e.codigo}-${String(i)}`} className="flex gap-2 text-xs leading-snug text-silver">
                <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
                <span>
                  {e.mensaje}
                  {e.norma && <span className="ml-1 text-text-gray-light">({e.norma})</span>}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {advertencias.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <p className="text-xs font-bold text-text-gray-light">Para revisar</p>
          <ul className="mt-2 flex flex-col gap-2">
            {advertencias.map((a, i) => (
              <li key={`${a.codigo}-${String(i)}`} className="text-xs leading-snug text-text-gray-light">
                {a.mensaje}
                {a.norma && <span className="ml-1">({a.norma})</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function EditorCuotas({ moneda, cuotas, total, suma, fechaBase, etapas, onCambio }: { moneda: Moneda; cuotas: DatosContrato['honorarios']['cuotas']; total: number; suma: number; fechaBase: string; etapas: boolean; onCambio: (c: DatosContrato['honorarios']['cuotas']) => void }) {
  const [cantidad, setCantidad] = useState('3');

  /** Reparte el total en N cuotas mensuales iguales a partir de la fecha del contrato; la última absorbe el redondeo. */
  function repartir() {
    const n = Math.max(1, Math.min(60, Math.floor(Number(cantidad)) || 1));
    const base = Math.floor(total / n);
    const [a, m, d] = fechaBase.split('-').map(Number) as [number, number, number];
    onCambio(
      Array.from({ length: n }, (_, i) => {
        const mes = m - 1 + i;
        const fecha = new Date(Date.UTC(a + Math.floor(mes / 12), mes % 12, Math.min(d, 28)));
        return { concepto: i === 0 ? 'Anticipo' : `Cuota ${String(i + 1)}`, vencimiento: fecha.toISOString().slice(0, 10), monto: i === n - 1 ? total - base * (n - 1) : base };
      })
    );
  }

  return (
    <div className="rounded-sharp border border-line p-4">
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <h3 className="mr-auto text-sm font-bold text-white">{etapas ? 'Etapas y oportunidades de pago' : 'Cuotas'}</h3>
        {!etapas && (
          <>
            <Campo etiqueta="Cantidad de cuotas">{(i) => <Input id={i} type="number" min={1} max={60} className={`${campoClases} h-8 w-20`} value={cantidad} onChange={(e) => setCantidad(e.target.value)} />}</Campo>
            <Button type="button" variant="ghost" size="sm" className={botonSecundario} disabled={total <= 0} onClick={repartir}>
              Repartir en cuotas iguales
            </Button>
          </>
        )}
      </div>
      {cuotas.map((c, i) => (
        <div key={i} className="mb-2 grid gap-2 sm:grid-cols-[1fr_9.5rem_9rem_auto] sm:items-end">
          <Texto etiqueta="Concepto" valor={c.concepto} onCambio={(v) => onCambio(cuotas.map((x, j) => (j === i ? { ...x, concepto: v } : x)))} placeholder={etapas ? 'Ej.: Al contestarse la demanda' : 'Cuota'} />
          <Texto etiqueta={etapas ? 'Fecha (opcional)' : 'Vencimiento'} tipo="date" valor={c.vencimiento ?? ''} onCambio={(v) => onCambio(cuotas.map((x, j) => (j === i ? { ...x, vencimiento: v === '' ? null : v } : x)))} />
          <Monto etiqueta="Importe" moneda={moneda} centavos={c.monto} onCambio={(m) => onCambio(cuotas.map((x, j) => (j === i ? { ...x, monto: m } : x)))} />
          <button type="button" className="mb-2 text-text-gray-light hover:text-warning" aria-label={`Quitar la fila ${String(i + 1)}`} onClick={() => onCambio(cuotas.filter((_, j) => j !== i))}>
            <Trash2Icon className="size-4" aria-hidden />
          </button>
        </div>
      ))}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" className={botonSecundario} onClick={() => onCambio([...cuotas, { concepto: '', vencimiento: null, monto: Math.max(0, total - suma) }])}>
          <PlusIcon className="mr-1.5 size-3.5" aria-hidden />
          Agregar {etapas ? 'una etapa' : 'una cuota'}
        </Button>
        <p className={`text-xs tabular-nums ${suma === total ? 'text-success' : 'text-warning'}`}>
          {importe(suma, moneda)} de {importe(total, moneda)}
          {suma !== total && total > 0 ? ` · faltan ${importe(total - suma, moneda)}` : ''}
        </p>
      </div>
    </div>
  );
}
