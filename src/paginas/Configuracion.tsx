import { useCallback, useEffect, useState } from 'react';
import { BuildingIcon, CheckIcon, CreditCardIcon, KeyRoundIcon, MessageCircleIcon, UsersIcon } from 'lucide-react';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { api, type ConfiguracionEstudio, type DatosEstudio } from '../api/configuracion';
import { api as alertasApi, mensajeDeError } from '../api/alertas';
import { api as portalApi, type EstadoPortal } from '../api/portal';
import { api as mevApi, type DiagnosticoMev, type VeredictoMev } from '../api/mev';
import { api as usuariosApi, ROLES_USUARIO, type RolUsuario, type UsuarioEstudio } from '../api/usuarios';
import { sesionActual } from '../api/whoami';
import { ErrorBanner } from '../componentes/ErrorBanner';
import { ListSkeleton } from '../componentes/ListSkeleton';
import { PageHeader } from '../componentes/PageHeader';
import { Elegir, Porcentaje } from '../componentes/contratos/campos';
import { porcentaje } from '../lib/cupones';
import { haceCuanto } from '../lib/fechas';

const campoClases = 'rounded-sharp bg-graphite border-line focus-visible:ring-silver';
const etiquetaClases = 'text-xs text-text-gray-light';
const botonPrincipal =
  'rounded-sharp bg-gradient-to-br from-silver via-silver-deep to-silver text-structural-black font-bold uppercase tracking-[0.08em] text-xs hover:brightness-110 focus-visible:ring-2 focus-visible:ring-silver';
const botonSecundario = 'rounded-sharp border border-line text-text-gray-light hover:text-white';

/**
 * Lo que cada estudio configura por su cuenta: el número de WhatsApp de los avisos y las credenciales del Portal de
 * Notificaciones. Las carga el titular; nadie más las habilita ni las maneja, y ninguna pantalla las vuelve a mostrar.
 */
export function Configuracion() {
  const [cfg, setCfg] = useState<ConfiguracionEstudio | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(() => {
    api
      .obtener()
      .then((c) => {
        setCfg(c);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(recargar, [recargar]);

  return (
    <div>
      <PageHeader
        eyebrow="Estudio"
        title="Configuración"
        descripcion="Los datos del estudio, los avisos por WhatsApp, la lectura del portal de la SCBA y la cuenta de Mercado Pago son tuyos: los cargás vos y solo vos los manejás."
      />
      {error && <ErrorBanner message={error} />}
      {!cfg && !error && <ListSkeleton rows={2} />}
      {cfg && (
        <div className="flex flex-col gap-8">
          {!cfg.puede_editar && (
            <p className="rounded-sharp border border-line px-4 py-3 text-sm text-text-gray-light">
              Solo el titular del estudio puede cambiar esto. En la demostración tampoco se puede.
            </p>
          )}
          <SeccionEstudio />
          <SeccionUsuarios />
          <SeccionWhatsApp cfg={cfg} recargar={recargar} />
          <SeccionPortal cfg={cfg} recargar={recargar} />
          <SeccionMercadoPago cfg={cfg} recargar={recargar} />
          {cfg.puede_editar && <SeccionPruebaMev />}
        </div>
      )}
    </div>
  );
}

function Encabezado({ icono: Icono, titulo, estado, activo }: { icono: typeof KeyRoundIcon; titulo: string; estado: string; activo: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <Icono className="h-5 w-5 text-silver" strokeWidth={1.5} aria-hidden="true" />
        <h2 className="text-lg font-black text-white">{titulo}</h2>
      </div>
      <span className={`inline-flex items-center gap-1.5 text-xs ${activo ? 'text-success' : 'text-text-gray-light'}`}>
        {activo && <CheckIcon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />}
        {estado}
      </span>
    </div>
  );
}

function Mensaje({ texto, tipo }: { texto: string | null; tipo: 'ok' | 'error' }) {
  if (!texto) return null;
  return (
    <p role={tipo === 'error' ? 'alert' : 'status'} className={`mt-4 text-sm ${tipo === 'error' ? 'text-warning' : 'text-success'}`}>
      {texto}
    </p>
  );
}

function SeccionWhatsApp({ cfg, recargar }: { cfg: ConfiguracionEstudio; recargar: () => void }) {
  const { whatsapp: w, puede_editar: puedeEditar } = cfg;
  const [numero, setNumero] = useState('');
  const [codigo, setCodigo] = useState('');
  const [cambiando, setCambiando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: 'ok' | 'error' } | null>(null);

  const pidiendoNumero = cambiando || (!w.verificado && !w.pendiente_de_verificar);
  const esperandoCodigo = !cambiando && w.pendiente_de_verificar;
  const bloqueado = !puedeEditar || !w.plataforma_lista || ocupado;

  async function ejecutar(accion: () => Promise<string | null>) {
    setOcupado(true);
    setMensaje(null);
    try {
      const texto = await accion();
      if (texto) setMensaje({ texto, tipo: 'ok' });
    } catch (e) {
      setMensaje({ texto: mensajeDeError(e), tipo: 'error' });
    } finally {
      setOcupado(false);
      recargar();
    }
  }

  const enviarCodigo = (e: React.FormEvent) => {
    e.preventDefault();
    void ejecutar(async () => {
      const r = await api.cargarWhatsApp(numero);
      setNumero('');
      setCambiando(false);
      return r.verificado ? 'Ese número ya estaba verificado.' : `Te mandamos un código por WhatsApp al ${r.numero}. Vence en ${r.vence_en_minutos ?? 10} minutos.`;
    });
  };

  const verificar = (e: React.FormEvent) => {
    e.preventDefault();
    void ejecutar(async () => {
      await api.verificarWhatsApp(codigo);
      setCodigo('');
      return 'Listo: número verificado. Desde ahora te avisamos por WhatsApp.';
    });
  };

  return (
    <section className="superficie p-6 sm:p-8" aria-labelledby="cfg-whatsapp">
      <Encabezado
        icono={MessageCircleIcon}
        titulo="Avisos por WhatsApp"
        estado={w.verificado ? 'Activos' : w.pendiente_de_verificar ? 'Falta verificar el número' : 'Sin número cargado'}
        activo={w.verificado}
      />
      <h3 id="cfg-whatsapp" className="sr-only">Avisos por WhatsApp</h3>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-silver-deep">
        Un resumen a la mañana, un recordatorio antes de cada audiencia, lo que vence hoy a la tarde y las novedades del portal apenas llegan. Se
        mandan al número que cargues acá.
      </p>

      {!w.plataforma_lista && (
        <p className="mt-4 rounded-sharp border border-line px-4 py-3 text-sm text-text-gray-light">
          Los avisos por WhatsApp todavía no están habilitados en el sistema. Cuando lo estén vas a poder cargar tu número acá.
        </p>
      )}

      {w.verificado && !cambiando && (
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div>
            <div className={etiquetaClases}>Número de aviso</div>
            <div className="mt-0.5 text-[15px] font-bold tabular-nums text-white">{w.numero}</div>
            {w.origen === 'entorno' && <div className="mt-0.5 text-xs text-text-gray-light">Cargado por quien instaló el sistema. Cargá el tuyo para reemplazarlo.</div>}
          </div>
          {puedeEditar && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                size="sm"
                className={botonSecundario}
                disabled={bloqueado}
                onClick={() => void ejecutar(async () => {
                  if (!window.confirm('Se enviará un WhatsApp de prueba a tu número. ¿Seguimos?')) return null;
                  const r = await alertasApi.enviarPrueba();
                  return `Aviso de prueba enviado (${r.pendientes} novedades pendientes). Revisá tu WhatsApp.`;
                })}
              >
                Enviar aviso de prueba
              </Button>
              <Button variant="ghost" size="sm" className={botonSecundario} disabled={bloqueado} onClick={() => setCambiando(true)}>
                Cambiar número
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={botonSecundario}
                disabled={bloqueado}
                onClick={() => void ejecutar(async () => {
                  if (!window.confirm('Vas a dejar de recibir avisos por WhatsApp. ¿Quitamos el número?')) return null;
                  await api.quitarWhatsApp();
                  return 'Número quitado: no vas a recibir más avisos por WhatsApp.';
                })}
              >
                Quitar
              </Button>
            </div>
          )}
        </div>
      )}

      {pidiendoNumero && puedeEditar && w.plataforma_lista && (
        <form onSubmit={enviarCodigo} className="mt-5 flex max-w-md flex-col gap-3">
          <div>
            <label htmlFor="cfg-numero" className={etiquetaClases}>Tu número de WhatsApp (celular, con código de área y sin el 15)</label>
            <Input
              id="cfg-numero"
              className={`${campoClases} mt-1`}
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              placeholder="221 612-3456"
              inputMode="tel"
              autoComplete="tel"
              required
            />
          </div>
          <p className="text-xs leading-relaxed text-text-gray-light">Te mandamos un código a ese número para confirmar que es tuyo. Hasta que lo confirmes no se usa.</p>
          <div className="flex gap-2">
            <Button type="submit" className={botonPrincipal} disabled={bloqueado || numero.trim() === ''}>
              {ocupado ? 'Enviando…' : 'Enviarme el código'}
            </Button>
            {cambiando && (
              <Button type="button" variant="ghost" className={botonSecundario} onClick={() => setCambiando(false)}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
      )}

      {esperandoCodigo && puedeEditar && (
        <form onSubmit={verificar} className="mt-5 flex max-w-md flex-col gap-3">
          <div>
            <label htmlFor="cfg-codigo" className={etiquetaClases}>Código que te llegó por WhatsApp al {w.numero}</label>
            <Input
              id="cfg-codigo"
              className={`${campoClases} mt-1 text-center text-lg tracking-[0.4em] tabular-nums`}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" className={botonPrincipal} disabled={bloqueado || codigo.length !== 6}>
              {ocupado ? 'Verificando…' : 'Verificar'}
            </Button>
            <Button type="button" variant="ghost" className={botonSecundario} onClick={() => setCambiando(true)} disabled={ocupado}>
              Cambiar el número
            </Button>
          </div>
        </form>
      )}

      <Mensaje texto={mensaje?.texto ?? null} tipo={mensaje?.tipo ?? 'ok'} />
    </section>
  );
}

const CAMPOS_ESTUDIO: { clave: keyof Omit<DatosEstudio, 'puede_editar'>; etiqueta: string; ayuda?: string; placeholder?: string }[] = [
  {
    clave: 'domicilio_procesal',
    etiqueta: 'Domicilio procesal',
    ayuda: 'Va en los escritos que genera el sistema. Sin este dato no se genera ninguno.',
    placeholder: 'calle 12 N° 345, La Plata',
  },
  { clave: 'nombre', etiqueta: 'Nombre del estudio' },
  { clave: 'matricula', etiqueta: 'Matrícula', placeholder: 'T° … F° … CALP' },
  { clave: 'domicilio', etiqueta: 'Domicilio del estudio' },
  { clave: 'localidad', etiqueta: 'Localidad' },
];

/** Datos que el generador pone en los escritos. Los ve todo el estudio; los cambia el titular. */
function SeccionEstudio() {
  const [datos, setDatos] = useState<DatosEstudio | null>(null);
  const [borrador, setBorrador] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: 'ok' | 'error' } | null>(null);

  const cargar = useCallback((d: DatosEstudio) => {
    setDatos(d);
    setBorrador(Object.fromEntries(CAMPOS_ESTUDIO.map(({ clave }) => [clave, d[clave] ?? ''])));
  }, []);

  useEffect(() => {
    api.obtenerEstudio().then(cargar).catch((e: Error) => setMensaje({ texto: e.message, tipo: 'error' }));
  }, [cargar]);

  if (!datos) return mensaje ? <Mensaje texto={mensaje.texto} tipo="error" /> : null;

  const cambios = Object.fromEntries(
    CAMPOS_ESTUDIO.filter(({ clave }) => (borrador[clave] ?? '').trim() !== (datos[clave] ?? '')).map(({ clave }) => [clave, (borrador[clave] ?? '').trim()])
  );
  const hayCambios = Object.keys(cambios).length > 0;
  const falta = !datos.domicilio_procesal;

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setMensaje(null);
    try {
      cargar(await api.guardarEstudio(cambios));
      setMensaje({ texto: 'Datos guardados.', tipo: 'ok' });
    } catch (err) {
      setMensaje({ texto: mensajeDeError(err), tipo: 'error' });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="superficie p-6 sm:p-8" aria-labelledby="cfg-estudio">
      <Encabezado icono={BuildingIcon} titulo="Datos del estudio" estado={falta ? 'Falta el domicilio procesal' : 'Completo'} activo={!falta} />
      <h3 id="cfg-estudio" className="sr-only">Datos del estudio</h3>
      <form onSubmit={(e) => void guardar(e)} className="mt-5 grid max-w-3xl gap-4 sm:grid-cols-2">
        {CAMPOS_ESTUDIO.map(({ clave, etiqueta, ayuda, placeholder }) => (
          <div key={clave} className={clave === 'domicilio_procesal' ? 'sm:col-span-2' : undefined}>
            <label htmlFor={`cfg-${clave}`} className={etiquetaClases}>{etiqueta}</label>
            <Input
              id={`cfg-${clave}`}
              className={`${campoClases} mt-1`}
              value={borrador[clave] ?? ''}
              onChange={(e) => setBorrador((b) => ({ ...b, [clave]: e.target.value }))}
              placeholder={placeholder}
              maxLength={200}
              disabled={!datos.puede_editar || ocupado}
              required={clave === 'nombre'}
            />
            {ayuda && <p className="mt-1 text-xs text-text-gray-light">{ayuda}</p>}
          </div>
        ))}
        {datos.puede_editar && (
          <div className="sm:col-span-2">
            <Button type="submit" className={botonPrincipal} disabled={!hayCambios || ocupado}>
              {ocupado ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        )}
      </form>
      <Mensaje texto={mensaje?.texto ?? null} tipo={mensaje?.tipo ?? 'ok'} />
    </section>
  );
}

const etiquetaRol = (rol: RolUsuario) => ROLES_USUARIO.find((r) => r.valor === rol)?.etiqueta ?? rol;

/**
 * Quiénes entran al panel del estudio. Los ve todo el estudio; los habilita, cambia de rol o da de baja el titular.
 * Una baja no borra a la persona: deja de entrar y su nombre sigue en lo que hizo.
 */
function SeccionUsuarios() {
  const { usuario: yo, demo } = sesionActual();
  const esTitular = yo?.rol === 'titular' && !demo;
  const [usuarios, setUsuarios] = useState<UsuarioEstudio[] | null>(null);
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: 'ok' | 'error' } | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [agregando, setAgregando] = useState(false);
  const [nuevo, setNuevo] = useState({ nombre: '', apellido: '', email: '', rol: 'asociado' as RolUsuario });

  const cargar = useCallback(() => {
    usuariosApi.listar().then(setUsuarios).catch((e: Error) => setMensaje({ texto: e.message, tipo: 'error' }));
  }, []);
  useEffect(cargar, [cargar]);

  async function cambiar(u: UsuarioEstudio, cambios: { rol?: RolUsuario; activo?: boolean }) {
    if (cambios.activo === false && !window.confirm(`${u.nombre} ${u.apellido} no va a poder entrar más al panel. ¿Lo damos de baja?`)) return;
    setOcupado(u.id);
    setMensaje(null);
    try {
      await usuariosApi.actualizar(u.id, cambios);
      setMensaje({ texto: 'Cambio guardado.', tipo: 'ok' });
    } catch (err) {
      setMensaje({ texto: mensajeDeError(err), tipo: 'error' });
    } finally {
      setOcupado(null);
      cargar();
    }
  }

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado('nuevo');
    setMensaje(null);
    try {
      const creado = await usuariosApi.crear({ ...nuevo, nombre: nuevo.nombre.trim(), apellido: nuevo.apellido.trim() });
      setNuevo({ nombre: '', apellido: '', email: '', rol: 'asociado' });
      setAgregando(false);
      setMensaje({
        texto: `Listo. Falta un paso para que ${creado.email} pueda entrar: agregar ese email al acceso del panel en Cloudflare (Zero Trust, Access). Si no lo administrás vos, pedíselo a quien lo hace.`,
        tipo: 'ok',
      });
    } catch (err) {
      setMensaje({ texto: mensajeDeError(err), tipo: 'error' });
    } finally {
      setOcupado(null);
      cargar();
    }
  }

  return (
    <section className="superficie p-6 sm:p-8" aria-labelledby="cfg-usuarios">
      <Encabezado
        icono={UsersIcon}
        titulo="Usuarios del estudio"
        estado={usuarios ? (() => { const n = usuarios.filter((u) => u.activo === 1).length; return n === 1 ? '1 activo' : `${n} activos`; })() : ''}
        activo={true}
      />
      <h3 id="cfg-usuarios" className="sr-only">Usuarios del estudio</h3>

      <ul className="mt-5 flex flex-col divide-y divide-line">
        {usuarios?.map((u) => {
          const soyYo = u.id === yo?.id;
          const inactivo = u.activo !== 1;
          return (
            <li key={u.id} className={`flex flex-wrap items-center justify-between gap-3 py-3 ${inactivo ? 'opacity-60' : ''}`}>
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-white">
                  {u.nombre} {u.apellido}
                  {soyYo && <span className="ml-2 text-xs font-normal text-text-gray-light">(vos)</span>}
                  {inactivo && <span className="ml-2 text-xs font-normal text-warning">dado de baja</span>}
                </div>
                <div className="break-all text-xs text-text-gray-light">{u.email}</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {esTitular && !soyYo && !inactivo ? (
                  <select
                    aria-label={`Rol de ${u.nombre} ${u.apellido}`}
                    className={`${campoClases} h-9 border px-2 text-sm text-white`}
                    value={u.rol}
                    disabled={ocupado !== null}
                    onChange={(e) => void cambiar(u, { rol: e.target.value as RolUsuario })}
                  >
                    {ROLES_USUARIO.map((r) => (
                      <option key={r.valor} value={r.valor}>{r.etiqueta}</option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs uppercase tracking-[0.08em] text-silver-deep">{etiquetaRol(u.rol)}</span>
                )}
                {esTitular && !soyYo && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className={botonSecundario}
                    disabled={ocupado !== null}
                    onClick={() => void cambiar(u, { activo: inactivo })}
                  >
                    {inactivo ? 'Reactivar' : 'Dar de baja'}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {esTitular && !agregando && (
        <Button variant="ghost" size="sm" className={`${botonSecundario} mt-4`} onClick={() => setAgregando(true)}>
          + Agregar usuario
        </Button>
      )}

      {esTitular && agregando && (
        <form onSubmit={(e) => void agregar(e)} className="mt-5 grid max-w-3xl gap-4 sm:grid-cols-2" autoComplete="off">
          <div>
            <label htmlFor="usr-nombre" className={etiquetaClases}>Nombre</label>
            <Input id="usr-nombre" className={`${campoClases} mt-1`} value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} required maxLength={100} />
          </div>
          <div>
            <label htmlFor="usr-apellido" className={etiquetaClases}>Apellido</label>
            <Input id="usr-apellido" className={`${campoClases} mt-1`} value={nuevo.apellido} onChange={(e) => setNuevo({ ...nuevo, apellido: e.target.value })} required maxLength={100} />
          </div>
          <div>
            <label htmlFor="usr-email" className={etiquetaClases}>Email con el que va a entrar</label>
            <Input id="usr-email" type="email" className={`${campoClases} mt-1`} value={nuevo.email} onChange={(e) => setNuevo({ ...nuevo, email: e.target.value })} required spellCheck={false} />
          </div>
          <div>
            <label htmlFor="usr-rol" className={etiquetaClases}>Rol</label>
            <select
              id="usr-rol"
              className={`${campoClases} mt-1 h-9 w-full border px-2 text-sm text-white`}
              value={nuevo.rol}
              onChange={(e) => setNuevo({ ...nuevo, rol: e.target.value as RolUsuario })}
            >
              {ROLES_USUARIO.map((r) => (
                <option key={r.valor} value={r.valor}>{r.etiqueta}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-text-gray-light">{ROLES_USUARIO.find((r) => r.valor === nuevo.rol)?.descripcion}</p>
          </div>
          <p className="text-xs leading-relaxed text-text-gray-light sm:col-span-2">
            Darlo de alta acá no alcanza para que entre: también hay que agregar su email al acceso del panel en Cloudflare.
          </p>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" className={botonPrincipal} disabled={ocupado !== null}>
              {ocupado === 'nuevo' ? 'Guardando…' : 'Agregar'}
            </Button>
            <Button type="button" variant="ghost" className={botonSecundario} onClick={() => setAgregando(false)} disabled={ocupado !== null}>
              Cancelar
            </Button>
          </div>
        </form>
      )}

      <Mensaje texto={mensaje?.texto ?? null} tipo={mensaje?.tipo ?? 'ok'} />
    </section>
  );
}

/** Comisión de link de pago y checkout para Provincia de Buenos Aires, sin IVA: mercadopago.com.ar/ayuda/49750 (30/12/2026). */
const TARIFAS = [
  { plazo: 35, bp: 156 },
  { plazo: 18, bp: 356 },
  { plazo: 10, bp: 461 },
  { plazo: 0, bp: 660 },
];
const textoPlazo = (dias: number) => (dias === 0 ? 'al instante' : `a los ${dias} días`);

function SeccionMercadoPago({ cfg, recargar }: { cfg: ConfiguracionEstudio; recargar: () => void }) {
  const mp = cfg.mercado_pago;
  const actual = mp.conectado ? mp : null;
  const [credencial, setCredencial] = useState('');
  const [plazo, setPlazo] = useState(actual?.plazo_dias ?? 35);
  const [comision, setComision] = useState(actual?.comision_bp ?? 156);
  const [editando, setEditando] = useState<'credencial' | 'tarifa' | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: 'ok' | 'error' } | null>(null);
  const conCredencial = !actual || editando === 'credencial';

  async function hacer(accion: () => Promise<unknown>, listo: string) {
    setOcupado(true);
    setMensaje(null);
    try {
      await accion();
      setEditando(null);
      setMensaje({ texto: listo, tipo: 'ok' });
    } catch (err) {
      setMensaje({ texto: mensajeDeError(err), tipo: 'error' });
    } finally {
      // La credencial no queda en pantalla pase lo que pase.
      setCredencial('');
      setOcupado(false);
      recargar();
    }
  }
  function guardar(e: React.FormEvent) {
    e.preventDefault();
    const tarifa = { comision_bp: comision, plazo_dias: plazo };
    void hacer(() => (conCredencial ? api.conectarMercadoPago({ credencial: credencial.trim(), ...tarifa }) : api.cambiarTarifa(tarifa)), conCredencial ? 'Listo: la cuenta quedó conectada. Ya podés emitir cupones con enlace y QR.' : 'Comisión actualizada. Vale para los próximos cupones.');
  }

  return (
    <section className="superficie p-6 sm:p-8" aria-label="Mercado Pago">
      <Encabezado icono={CreditCardIcon} titulo="Mercado Pago" estado={actual ? 'Conectado' : 'Sin conectar'} activo={actual !== null} />
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-silver-deep">
        Tus cupones llevan un enlace y un QR para pagar con tarjeta, dinero en cuenta, Rapipago o Pago Fácil. El dinero entra a tu cuenta y el pago se registra solo en el contrato.
      </p>

      {actual && editando === null && (
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div>
            <div className={etiquetaClases}>Cuenta</div>
            <div className="mt-0.5 break-all text-[15px] font-bold text-white">{actual.cuenta}</div>
            <div className="mt-0.5 text-xs text-text-gray-light">Comisión {porcentaje(actual.comision_bp)} más IVA, con el dinero disponible {textoPlazo(actual.plazo_dias)}.</div>
            {actual.error ? (
              <div role="alert" className="mt-1 text-xs text-warning">La última consulta de pagos falló: {actual.error}</div>
            ) : (
              actual.leido_en && <div className="mt-1 text-xs text-text-gray-light">Última consulta de pagos {haceCuanto(actual.leido_en)}.</div>
            )}
          </div>
          {cfg.puede_editar && (
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" className={botonSecundario} disabled={ocupado} onClick={() => setEditando('tarifa')}>Cambiar comisión</Button>
              <Button variant="ghost" size="sm" className={botonSecundario} disabled={ocupado} onClick={() => setEditando('credencial')}>Cambiar credencial</Button>
              <Button
                variant="ghost"
                size="sm"
                className={botonSecundario}
                disabled={ocupado}
                onClick={() => {
                  if (window.confirm('Los próximos cupones saldrán solo por transferencia y el sistema dejará de ver las devoluciones. ¿Desconectamos la cuenta?')) void hacer(api.desconectarMercadoPago, 'Cuenta desconectada.');
                }}
              >
                Desconectar
              </Button>
            </div>
          )}
        </div>
      )}

      {cfg.puede_editar && cfg.portal.cifrado_listo && (!actual || editando !== null) && (
        <form onSubmit={guardar} className="mt-5 flex max-w-xl flex-col gap-4" autoComplete="off">
          {conCredencial && (
            <>
              <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-silver">
                <li>Entrá a <a href="https://www.mercadopago.com.ar/developers/panel/app" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-white">Tus integraciones</a> con la cuenta donde querés cobrar.</li>
                <li>Tocá Crear aplicación y elegí la solución <strong className="text-white">Checkout Pro</strong> y el tipo de API <strong className="text-white">API de Orders</strong>. El nombre es para vos, por ejemplo “Cupones”.</li>
                <li>Dentro de la aplicación pasá de Prueba a <strong className="text-white">Producción</strong>, activá las credenciales si te lo pide y copiá el <strong className="text-white">Access Token</strong>. Las de prueba empiezan igual, pero no cobran dinero real.</li>
                <li>Pegalo acá. No lo mandes por chat ni por mail: permite operar con tu cuenta.</li>
              </ol>
              <div>
                <label htmlFor="cfg-mp" className={etiquetaClases}>Access Token de producción</label>
                <Input id="cfg-mp" type="password" className={`${campoClases} mt-1`} value={credencial} onChange={(e) => setCredencial(e.target.value)} placeholder="APP_USR-…" autoComplete="new-password" required />
              </div>
            </>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Elegir
              etiqueta="Cuándo disponés del dinero"
              valor={TARIFAS.some((t) => t.plazo === plazo && t.bp === comision) ? String(plazo) : 'otra'}
              onCambio={(v) => {
                const t = TARIFAS.find((x) => String(x.plazo) === v);
                if (!t) return;
                setPlazo(t.plazo);
                setComision(t.bp);
              }}
              opciones={[...TARIFAS.map((t) => ({ valor: String(t.plazo), texto: `${textoPlazo(t.plazo)[0]!.toUpperCase()}${textoPlazo(t.plazo).slice(1)} · ${porcentaje(t.bp)}` })), ...(TARIFAS.some((t) => t.plazo === plazo && t.bp === comision) ? [] : [{ valor: 'otra', texto: 'Otra comisión' }])]}
              ayuda="Tiene que ser el mismo plazo que elegiste en tu cuenta de Mercado Pago."
            />
            <Porcentaje etiqueta="Comisión sin IVA" bp={comision} onCambio={setComision} ayuda="Tarifas publicadas para Provincia de Buenos Aires. Si la tuya es otra, corregila." />
          </div>
          <p className="text-xs leading-relaxed text-text-gray-light">
            {conCredencial && 'Antes de guardar la probamos; si Mercado Pago la rechaza, no se guarda nada. Se guarda cifrada y ninguna pantalla la vuelve a mostrar. '}
            Con esta comisión se calcula el costo de cobro, que paga el cliente solo si lo aceptó en el contrato.
          </p>
          <div className="flex gap-2">
            <Button type="submit" className={botonPrincipal} disabled={ocupado || (conCredencial && credencial.trim() === '')}>{ocupado ? 'Comprobando…' : conCredencial ? 'Probar y conectar' : 'Guardar'}</Button>
            {editando && <Button type="button" variant="ghost" className={botonSecundario} disabled={ocupado} onClick={() => setEditando(null)}>Cancelar</Button>}
          </div>
        </form>
      )}
      <Mensaje texto={mensaje?.texto ?? null} tipo={mensaje?.tipo ?? 'ok'} />
    </section>
  );
}

function SeccionPortal({ cfg, recargar }: { cfg: ConfiguracionEstudio; recargar: () => void }) {
  const { portal: p, puede_editar: puedeEditar } = cfg;
  const [domicilio, setDomicilio] = useState('');
  const [clave, setClave] = useState('');
  const [cambiando, setCambiando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: 'ok' | 'error' } | null>(null);
  const [estado, setEstado] = useState<EstadoPortal | null>(null);

  useEffect(() => {
    if (!p.cargado) return;
    portalApi.obtenerEstado().then(setEstado).catch(() => setEstado(null));
  }, [p.cargado, p.actualizado_en]);

  const mostrandoFormulario = cambiando || !p.cargado;
  const bloqueado = !puedeEditar || !p.cifrado_listo || ocupado;

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setMensaje(null);
    try {
      await api.cargarPortal(domicilio.trim(), clave);
      setDomicilio('');
      setCambiando(false);
      setMensaje({ texto: 'Listo: el portal aceptó tus credenciales y quedaron guardadas. En unos minutos empieza a leer tus notificaciones.', tipo: 'ok' });
    } catch (err) {
      setMensaje({ texto: mensajeDeError(err), tipo: 'error' });
    } finally {
      // La contraseña no queda en pantalla pase lo que pase.
      setClave('');
      setOcupado(false);
      recargar();
    }
  }

  async function quitar() {
    if (!window.confirm('El sistema dejará de leer tu portal y de avisarte las novedades. ¿Quitamos las credenciales?')) return;
    setOcupado(true);
    setMensaje(null);
    try {
      await api.quitarPortal();
      setMensaje({ texto: 'Credenciales borradas.', tipo: 'ok' });
    } catch (err) {
      setMensaje({ texto: mensajeDeError(err), tipo: 'error' });
    } finally {
      setOcupado(false);
      recargar();
    }
  }

  const lectura = !p.cargado || estado === null
    ? null
    : estado.pausada
      ? 'Lectura PAUSADA: el portal rechazó la contraseña. Cargá las credenciales de nuevo.'
      : estado.errores_consecutivos > 0
        ? `La última lectura falló${estado.ultimo_error ? `: ${estado.ultimo_error}` : '.'}`
        : estado.ultimo_ok
          ? `Última lectura ${haceCuanto(estado.ultimo_ok)}: ${estado.ultimas_nuevas} novedades nuevas.`
          : 'Todavía no hizo su primera lectura (se hace sola cada 30 minutos, de 7 a 22 hs).';

  return (
    <section className="superficie p-6 sm:p-8" aria-labelledby="cfg-portal">
      <Encabezado
        icono={KeyRoundIcon}
        titulo="Portal de Notificaciones de la SCBA"
        estado={p.cargado ? 'Conectado' : 'Sin credenciales'}
        activo={p.cargado}
      />
      <h3 id="cfg-portal" className="sr-only">Portal de Notificaciones</h3>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-silver-deep">
        Con tu domicilio electrónico y tu contraseña el sistema entra solo al portal, trae tus notificaciones y te propone el plazo de cada una. Son
        tus credenciales personales: se cargan una sola vez.
      </p>

      {!p.cifrado_listo && (
        <p className="mt-4 rounded-sharp border border-line px-4 py-3 text-sm text-text-gray-light">
          El sistema todavía no puede guardar credenciales (falta una clave de seguridad). Avisale al administrador.
        </p>
      )}

      {p.cargado && !cambiando && (
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div>
            <div className={etiquetaClases}>Domicilio electrónico</div>
            <div className="mt-0.5 break-all text-[15px] font-bold text-white">{p.etiqueta ?? 'Cargado por quien instaló el sistema'}</div>
            {p.propio && p.actualizado_en && <div className="mt-0.5 text-xs text-text-gray-light">Cargado {haceCuanto(p.actualizado_en)}. La contraseña no se vuelve a mostrar.</div>}
            {lectura && <div className="mt-1 text-xs text-text-gray-light">{lectura}</div>}
          </div>
          {puedeEditar && (
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" className={botonSecundario} disabled={bloqueado} onClick={() => setCambiando(true)}>
                {p.propio ? 'Cambiar credenciales' : 'Cargar las mías'}
              </Button>
              {p.propio && (
                <Button variant="ghost" size="sm" className={botonSecundario} disabled={bloqueado} onClick={() => void quitar()}>
                  Quitar
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {mostrandoFormulario && puedeEditar && p.cifrado_listo && (
        <form onSubmit={(e) => void guardar(e)} className="mt-5 flex max-w-md flex-col gap-3" autoComplete="off">
          <div>
            <label htmlFor="cfg-domicilio" className={etiquetaClases}>Domicilio electrónico</label>
            <Input
              id="cfg-domicilio"
              className={`${campoClases} mt-1`}
              value={domicilio}
              onChange={(e) => setDomicilio(e.target.value)}
              placeholder="20123456789@notificaciones.scba.gov.ar"
              autoComplete="off"
              spellCheck={false}
              required
            />
          </div>
          <div>
            <label htmlFor="cfg-clave" className={etiquetaClases}>Contraseña del portal</label>
            <Input id="cfg-clave" type="password" className={`${campoClases} mt-1`} value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="new-password" required />
          </div>
          <p className="text-xs leading-relaxed text-text-gray-light">
            Antes de guardar entramos una vez al portal para comprobar que son correctas; si las rechaza, no se guarda nada. Se guardan cifradas y
            ninguna pantalla las vuelve a mostrar.
          </p>
          <div className="flex gap-2">
            <Button type="submit" className={botonPrincipal} disabled={bloqueado || domicilio.trim() === '' || clave === ''}>
              {ocupado ? 'Comprobando con el portal…' : 'Comprobar y guardar'}
            </Button>
            {cambiando && (
              <Button type="button" variant="ghost" className={botonSecundario} onClick={() => { setCambiando(false); setClave(''); }} disabled={ocupado}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
      )}

      <Mensaje texto={mensaje?.texto ?? null} tipo={mensaje?.tipo ?? 'ok'} />
    </section>
  );
}

const VEREDICTOS_MEV: Record<VeredictoMev, { texto: string; bueno: boolean }> = {
  ingreso_ok: { texto: 'MEV dejó entrar desde el servidor y mostró la pantalla de elección de organismo. La conexión directa es viable: falta el paso siguiente (elegir jurisdicción y listar los sets).', bueno: true },
  verificacion_humana: {
    texto: 'MEV pidió la verificación de "persona humana". Desde el servidor no se puede resolver: la conexión directa no es viable por este camino.',
    bueno: false,
  },
  bloqueado: { texto: 'MEV (o un filtro delante) bloqueó el pedido del servidor. La conexión directa no es viable por este camino.', bueno: false },
  ingreso_rechazado: { texto: 'MEV no aceptó el ingreso: revisá usuario y clave. No es un bloqueo; probá de nuevo con los datos correctos.', bueno: false },
  sin_respuesta: { texto: 'MEV no respondió a tiempo. Probá de nuevo en unos minutos.', bueno: false },
  pagina_distinta: { texto: 'MEV respondió una página que el sistema no reconoce (cambió su formato o la sesión no quedó abierta).', bueno: false },
};

/** Diagnóstico temporal: ¿MEV deja entrar y leer una causa desde el servidor? No guarda la clave. */
function SeccionPruebaMev() {
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [depto, setDepto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<DiagnosticoMev | null>(null);

  async function probar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError(null);
    setResultado(null);
    try {
      setResultado(await mevApi.probar({ usuario: usuario.trim(), clave, depto: depto.trim().toUpperCase() }));
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      // La clave no queda en pantalla ni se guarda.
      setClave('');
      setOcupado(false);
    }
  }

  const veredicto = resultado ? VEREDICTOS_MEV[resultado.veredicto] : null;

  return (
    <section className="superficie p-6 sm:p-8" aria-labelledby="cfg-mev">
      <Encabezado icono={KeyRoundIcon} titulo="Prueba de conexión con MEV" estado="Diagnóstico" activo={false} />
      <h3 id="cfg-mev" className="sr-only">Prueba de conexión con MEV</h3>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-silver-deep">
        Comprueba si MEV deja entrar desde el servidor, sin tu navegador. Hace como máximo tres pedidos (pantalla de ingreso, ingreso y pantalla de elección de organismo),
        no abre causas ni baja documentos, no guarda tu clave y, si MEV muestra la verificación de persona humana, se detiene. Usá una sola vez y con la clave correcta: varias
        pruebas con una clave mala podrían bloquear tu cuenta de MEV.
      </p>
      <form onSubmit={(e) => void probar(e)} className="mt-5 flex max-w-md flex-col gap-3" autoComplete="off">
        <div>
          <label htmlFor="mev-usuario" className={etiquetaClases}>Usuario de MEV</label>
          <Input id="mev-usuario" className={`${campoClases} mt-1`} value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="off" spellCheck={false} required />
        </div>
        <div>
          <label htmlFor="mev-clave" className={etiquetaClases}>Clave de MEV</label>
          <Input id="mev-clave" type="password" className={`${campoClases} mt-1`} value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="new-password" required />
        </div>
        <div>
          <label htmlFor="mev-depto" className={etiquetaClases}>Departamento judicial (opcional, código como LP; vacío = todos)</label>
          <Input id="mev-depto" className={`${campoClases} mt-1`} value={depto} onChange={(e) => setDepto(e.target.value)} maxLength={4} />
        </div>
        <div>
          <Button type="submit" className={botonPrincipal} disabled={ocupado || usuario.trim() === '' || clave === ''}>
            {ocupado ? 'Probando con MEV…' : 'Probar conexión'}
          </Button>
        </div>
      </form>
      {error && <Mensaje texto={error} tipo="error" />}
      {resultado && veredicto && (
        <div className="mt-5 max-w-2xl text-sm">
          <Mensaje texto={veredicto.texto} tipo={veredicto.bueno ? 'ok' : 'error'} />
          <ul className="mt-3 flex flex-col gap-1 text-xs text-text-gray-light">
            {resultado.pasos.map((p) => (
              <li key={p.paso}>
                {p.paso === 'pagina_de_ingreso' ? 'Pantalla de ingreso' : p.paso === 'ingreso' ? 'Ingreso' : 'Pantalla de organismos'}: respuesta {p.estado_http ?? 'ninguna'}
                {p.ruta_final ? `, página ${p.ruta_final}` : ''}
                {p.verificacion_humana ? ', pidió verificación de persona humana' : ''}
                {p.bloqueo_de_red ? ', bloqueo' : ''}
                {p.nota ? `, ${p.nota}` : ''}
              </li>
            ))}
            {resultado.departamentos.length > 0 && <li>Departamentos que ofrece MEV: {resultado.departamentos.join(', ')}</li>}
          </ul>
          {resultado.pantalla_organismos && (
            <details className="mt-3 text-xs text-text-gray-light">
              <summary className="cursor-pointer">Estructura de la pantalla de MEV (para copiar y pasar)</summary>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap">{JSON.stringify(resultado.pantalla_organismos, null, 2)}</pre>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
