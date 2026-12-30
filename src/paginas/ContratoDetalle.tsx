import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { DownloadIcon } from 'lucide-react';
import { api, type ContratoDetalle as Detalle, type Moneda } from '../api/contratos';
import { sesionActual } from '../api/whoami';
import { ETIQUETA_TEXTO, MEDIOS, NOMBRE_MONEDA, importe, pesos } from '../lib/contratos';
import { hoyEnArgentina, fechaLarga } from '../lib/fechas';
import { Button } from '@/componentes/ui/button';
import { ErrorBanner } from '../componentes/ErrorBanner';
import { ListSkeleton } from '../componentes/ListSkeleton';
import { EstadoBadge } from '../componentes/EstadoBadge';
import { CuponDeContrato } from '../componentes/contabilidad/FormCupon';
import { BotonAnular } from '../componentes/contabilidad/BotonAnular';
import { BotonEliminar } from '../componentes/BotonEliminar';
import { Monto, Texto, Elegir, Seccion, botonPrincipal, botonSecundario } from '../componentes/contratos/campos';

type Panel = 'cupon' | 'pago' | 'cargo' | 'resultado' | 'ejecucion' | 'cerrar' | 'registro' | 'costo' | 'intimar' | null;
const COLORES: Record<string, 'success' | 'warning' | 'neutral'> = { Cobrado: 'success', 'Para intimar': 'warning', 'En ejecución': 'warning' };
const MOTIVOS = [
  { valor: 'cumplido', texto: 'Cumplido: terminó la gestión y está todo cobrado' },
  { valor: 'rescindido', texto: 'Rescindido de común acuerdo' },
  { valor: 'revocado', texto: 'El cliente revocó el poder o el patrocinio' },
  { valor: 'renuncia', texto: 'Renuncia del profesional' },
  { valor: 'otro', texto: 'Otro motivo' },
];

/** Ficha de un contrato: estado de cobranza, cuotas y pagos, y las acciones según el estado (firmar, cobrar, intimar, ejecutar, cerrar). */
export function ContratoDetalle() {
  const { id = '' } = useParams<{ id: string }>();
  const navegar = useNavigate();
  const [c, setC] = useState<Detalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setC(await api.obtener(id));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el contrato.');
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function hacer(accion: () => Promise<unknown>, mensaje?: string) {
    setOcupado(true);
    setError(null);
    setAviso(null);
    try {
      await accion();
      if (mensaje) setAviso(mensaje);
      setPanel(null);
      await cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar la acción.');
    } finally {
      setOcupado(false);
    }
  }

  if (!c) return error ? <ErrorBanner message={error} /> : <ListSkeleton rows={6} />;
  const d = c.datos;
  const esVigente = c.estado === 'vigente';
  const porcentaje = c.modalidad === 'porcentaje';
  const marcas = c.etiquetas.filter((e) => ['cobrado', 'para_intimar', 'en_ejecucion', 'pendiente_resultado'].includes(e));

  return (
    <div>
      <div className="mb-6">
        <p className="eyebrow">
          <Link to="/contratos" className="hover:text-white">Contratos</Link> · {c.numero}
        </p>
        <h1 className="mt-1.5 text-[26px] font-black leading-tight text-white sm:text-[30px]">{c.clientes.join(', ') || 'Contrato'}</h1>
        <p className="mt-1.5 text-sm text-silver-deep">{c.tipo_nombre}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <EstadoBadge estado={ETIQUETA_TEXTO[c.estado]} colorMap={COLORES} />
          {marcas.map((m) => (
            <EstadoBadge key={m} estado={ETIQUETA_TEXTO[m]} colorMap={COLORES} />
          ))}
          {c.fecha_firma && <span className="self-center text-xs text-text-gray-light">Firmado el {fechaLarga(c.fecha_firma)}</span>}
          {c.cierre_motivo && <span className="self-center text-xs text-text-gray-light">Cerrado: {c.cierre_motivo}</span>}
        </div>
      </div>

      {error && <ErrorBanner message={error} />}
      {aviso && <p className="mb-4 text-sm text-success" role="status">{aviso}</p>}

      {c.estado !== 'borrador' && (
        <dl className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Cifra etiqueta="Total" valor={porcentaje && c.cobranza.total === 0 ? `${String((c.porcentaje_bp ?? 0) / 100).replace('.', ',')} %` : importe(c.cobranza.total, c.moneda)} detalle={porcentaje && c.cobranza.total === 0 ? 'del resultado del juicio' : 'honorarios del contrato'} />
          <Cifra etiqueta="Cobrado" valor={importe(c.cobranza.pagado, c.moneda)} detalle={`${c.pagos.length} ${c.pagos.length === 1 ? 'pago' : 'pagos'}`} tono="ok" />
          <Cifra etiqueta="Saldo" valor={importe(c.cobranza.saldo, c.moneda)} detalle={c.cobranza.proxima?.vencimiento ? `próximo: ${fechaLarga(c.cobranza.proxima.vencimiento)}` : 'sin vencimientos próximos'} />
          <Cifra etiqueta="Vencido" valor={importe(c.cobranza.vencido, c.moneda)} detalle={c.cobranza.dias_mora_max > 0 ? `${String(c.cobranza.dias_mora_max)} días de mora` : 'al día'} tono={c.cobranza.vencido > 0 ? 'alerta' : undefined} />
        </dl>
      )}

      <div className="mb-6 flex flex-wrap gap-2">
        {c.estado === 'borrador' && (
          <>
            <Link to={`/contratos/${c.id}/editar`} className={`${botonPrincipal} inline-flex h-9 items-center px-4`}>Editar</Link>
            <Button variant="ghost" className={`${botonSecundario} h-9`} disabled={ocupado || c.validacion.errores.length > 0} onClick={() => void hacer(() => api.firmar(c.id), 'Contrato firmado: ya está vigente y generó sus cuotas.')}>Firmar y dejar vigente</Button>
          </>
        )}
        <Button variant="ghost" className={`${botonSecundario} h-9`} disabled={ocupado} onClick={() => void hacer(() => api.descargarContrato(c.id, c.numero))}>
          <DownloadIcon className="mr-1.5 size-3.5" aria-hidden />
          Descargar Word
        </Button>
        {c.estado !== 'borrador' && c.cobranza.saldo > 0 && sesionActual().usuario?.rol === 'titular' && (
          <Button variant="ghost" className={`${botonSecundario} h-9`} onClick={() => setPanel(panel === 'cupon' ? null : 'cupon')}>Emitir cupón</Button>
        )}
        {esVigente && (
          <>
            <Button variant="ghost" className={`${botonSecundario} h-9`} onClick={() => setPanel(panel === 'pago' ? null : 'pago')}>Registrar pago</Button>
            <Button variant="ghost" className={`${botonSecundario} h-9`} onClick={() => setPanel(panel === 'cargo' ? null : 'cargo')}>Agregar un cargo</Button>
            {porcentaje && <Button variant="ghost" className={`${botonSecundario} h-9`} onClick={() => setPanel(panel === 'resultado' ? null : 'resultado')}>Cargar el resultado del juicio</Button>}
            {c.cobranza.vencido > 0 && <Button variant="ghost" className={`${botonSecundario} h-9 border-warning text-warning`} onClick={() => setPanel(panel === 'intimar' ? null : 'intimar')}>Intimar el pago</Button>}
            {c.cobranza.saldo > 0 && <Button variant="ghost" className={`${botonSecundario} h-9`} onClick={() => setPanel(panel === 'ejecucion' ? null : 'ejecucion')}>{c.ejecucion_desde ? 'Editar la ejecución' : 'Pasar a ejecución'}</Button>}
            <Button variant="ghost" className={`${botonSecundario} h-9`} onClick={() => setPanel(panel === 'registro' ? null : 'registro')}>Registro en el Colegio</Button>
            {!d.clausulas.costo_cobro && <Button variant="ghost" className={`${botonSecundario} h-9`} onClick={() => setPanel(panel === 'costo' ? null : 'costo')}>Costo de cobro</Button>}
            <Button variant="ghost" className={`${botonSecundario} h-9`} onClick={() => setPanel(panel === 'cerrar' ? null : 'cerrar')}>Cerrar el contrato</Button>
          </>
        )}
        {c.estado === 'cerrado' && <Button variant="ghost" className={`${botonSecundario} h-9`} disabled={ocupado} onClick={() => void hacer(() => api.reabrir(c.id), 'Contrato reabierto.')}>Reabrir</Button>}
        {c.estado === 'borrador' && (
          <BotonEliminar descripcion={`el borrador ${c.numero}`} eliminar={() => api.borrar(c.id)} alEliminar={() => navegar('/contratos')} alFallar={setError} />
        )}
      </div>

      {panel === 'cupon' && <div className="mb-6"><CuponDeContrato contrato={c} onCerrar={() => setPanel(null)} /></div>}
      {panel === 'pago' && <FormPago moneda={c.moneda} onGuardar={(p) => hacer(() => api.pagar(c.id, p), 'Pago registrado.')} ocupado={ocupado} saldo={c.cobranza.saldo} />}
      {panel === 'cargo' && <FormCargo moneda={c.moneda} onGuardar={(q) => hacer(() => api.agregarCuota(c.id, q), 'Cargo agregado.')} ocupado={ocupado} />}
      {panel === 'resultado' && <FormResultado porcentajeBp={c.porcentaje_bp ?? 0} actual={c.resultado_monto} onGuardar={(r) => hacer(() => api.cargarResultado(c.id, r), 'Resultado cargado: se calcularon los honorarios.')} ocupado={ocupado} />}
      {panel === 'intimar' && (
        <Seccion titulo="Intimar el pago" descripcion={`Vencido: ${importe(c.cobranza.vencido, c.moneda)}. Se genera una carta de intimación por lo vencido, con un plazo de 10 días corridos (como el art. 54 de la Ley 14.967). Revisala antes de enviarla, por ejemplo como carta documento.`}>
          <div className="flex flex-wrap gap-2">
            <Button className={`${botonPrincipal} h-9`} disabled={ocupado} onClick={() => void hacer(() => api.descargarIntimacion(c.id, c.numero))}>Descargar la carta (Word)</Button>
            <Button variant="ghost" className={`${botonSecundario} h-9`} disabled={ocupado} onClick={() => void hacer(() => api.intimar(c.id), 'Quedó anotado que se intimó hoy.')}>Anotar que ya se intimó hoy</Button>
          </div>
          {c.intimado_en && <p className="text-xs text-text-gray-light">Última intimación anotada: {fechaLarga(c.intimado_en)}.</p>}
        </Seccion>
      )}
      {panel === 'ejecucion' && <FormEjecucion actual={c.ejecucion_desde} detalle={c.ejecucion_detalle} ocupado={ocupado} onGuardar={(desde, det) => hacer(() => api.ejecucion(c.id, desde, det), desde ? 'Contrato en ejecución.' : 'Se quitó la ejecución.')} />}
      {panel === 'registro' && <FormRegistro actual={c.registro_colegio} ocupado={ocupado} onGuardar={(t) => hacer(() => api.registro(c.id, t), 'Registro anotado.')} />}
      {panel === 'costo' && <FormCosto actual={c.costo_cobro_aceptado_en} constancia={c.costo_cobro_constancia} ocupado={ocupado} onGuardar={(x) => hacer(() => api.aceptarCosto(c.id, x), x.aceptado_en ? 'Aceptación anotada: los próximos cupones suman el costo de cobro.' : 'Se quitó la aceptación.')} />}
      {panel === 'cerrar' && <FormCerrar moneda={c.moneda} ocupado={ocupado} saldo={c.cobranza.saldo} onGuardar={(m) => hacer(() => api.cerrar(c.id, m), 'Contrato cerrado.')} />}

      {c.validacion.errores.length > 0 && c.estado === 'borrador' && (
        <div className="superficie mb-6 border-l-2 border-l-warning p-4">
          <p className="text-sm font-bold text-warning">Antes de firmar hay que corregir:</p>
          <ul className="mt-2 list-disc pl-5 text-xs leading-snug text-silver">
            {c.validacion.errores.map((e, i) => (
              <li key={i}>{e.mensaje}{e.norma ? ` (${e.norma})` : ''}</li>
            ))}
          </ul>
        </div>
      )}

      {c.estado !== 'borrador' && (
        <div className="mb-6 grid gap-6 xl:grid-cols-2">
          <Seccion titulo="Cuotas y cargos">
            {c.cuotas.length === 0 ? (
              <p className="text-sm text-text-gray-light">{porcentaje ? 'Todavía no hay monto: se calcula cuando cargues el resultado del juicio.' : 'Este contrato no tiene cuotas cargadas.'}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {c.cuotas.map((q) => (
                  <li key={q.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-sharp border p-3 text-sm ${q.vencida ? 'border-warning' : 'border-line'}`}>
                    <div className="min-w-0">
                      <p className="font-bold text-white">{q.concepto}</p>
                      <p className="text-xs text-text-gray-light">{q.vencimiento ? `Vence el ${fechaLarga(q.vencimiento)}` : 'A la percepción'}{q.vencida ? ` · ${String(q.dias_mora)} días de mora` : ''}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-white">{importe(q.monto, c.moneda)}</p>
                      <p className={`text-xs ${q.saldo === 0 ? 'text-success' : q.vencida ? 'text-warning' : 'text-text-gray-light'}`}>{q.saldo === 0 ? 'Pagada' : `Saldo ${importe(q.saldo, c.moneda)}`}</p>
                    </div>
                    {esVigente && q.pagado === 0 && (
                      <BotonEliminar etiqueta="Quitar" descripcion={`la cuota "${q.concepto}"`} eliminar={() => api.borrarCuota(c.id, q.id)} alEliminar={() => void cargar()} alFallar={setError} />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Seccion>
          <Seccion titulo="Pagos recibidos">
            {c.pagos.length === 0 ? (
              <p className="text-sm text-text-gray-light">Todavía no se registró ningún pago.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {c.pagos.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sharp border border-line p-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-bold tabular-nums text-white">{importe(p.monto, c.moneda)}</p>
                      <p className="text-xs text-text-gray-light">{fechaLarga(p.fecha)}{p.monto_ars ? ` · recibido ${pesos(p.monto_ars)}` : ''}{p.medio ? ` · ${p.medio}` : ''}{p.recibo_numero ? ` · recibo ${p.recibo_numero}` : ''}{p.notas ? ` · ${p.notas}` : ''}</p>
                    </div>
                    <BotonAnular descripcion={`el pago de ${importe(p.monto, c.moneda)}`} anular={(motivo) => api.anularPago(c.id, p.id, motivo)} alAnular={() => void cargar()} />
                  </li>
                ))}
              </ul>
            )}
            {c.cobranza.exceso > 0 && <p className="text-xs text-warning">Se pagó {importe(c.cobranza.exceso, c.moneda)} de más que el total.</p>}
          </Seccion>
        </div>
      )}

      <Seccion titulo="Datos del contrato">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <Dato etiqueta="Lugar y fecha" valor={`${d.lugar}, ${d.fecha ? fechaLarga(d.fecha) : '—'}`} />
          <Dato etiqueta="Jurisdicción" valor={`${d.departamento_judicial}${d.competencia ? ` · ${d.competencia}` : ''}`} />
          <Dato etiqueta="Clientes" valor={d.clientes.map((x) => (x.tipo === 'juridica' ? x.razon_social : `${x.nombre} ${x.apellido}`)).join(', ')} />
          <Dato etiqueta="Profesionales" valor={d.profesionales.map((x) => `${x.nombre} ${x.apellido} (${x.matricula})`).join(', ')} />
          {d.causas.length > 0 && <Dato etiqueta="Causas" valor={d.causas.map((x) => x.caratula || x.descripcion).join(' · ')} />}
          {d.objeto && <Dato etiqueta="Objeto" valor={d.objeto} />}
          <Dato etiqueta="Honorarios" valor={textoHonorarios(d.honorarios)} />
          {c.costo_cobro_aceptado_en && <Dato etiqueta="Costo de cobro" valor={`Aceptado el ${fechaLarga(c.costo_cobro_aceptado_en)} · ${c.costo_cobro_constancia ?? ''}`} />}
          {c.registro_colegio && <Dato etiqueta="Registro en el Colegio" valor={c.registro_colegio} />}
          {c.ejecucion_desde && <Dato etiqueta="Juicio de honorarios" valor={`Desde el ${fechaLarga(c.ejecucion_desde)}${c.ejecucion_detalle ? ` · ${c.ejecucion_detalle}` : ''}`} />}
          {c.intimado_en && <Dato etiqueta="Última intimación" valor={fechaLarga(c.intimado_en)} />}
        </dl>
      </Seccion>

      {c.validacion.advertencias.length > 0 && (
        <div className="mt-6">
          <Seccion titulo="Para revisar">
            <ul className="list-disc pl-5 text-xs leading-snug text-text-gray-light">
              {c.validacion.advertencias.map((a, i) => (
                <li key={i}>{a.mensaje}{a.norma ? ` (${a.norma})` : ''}</li>
              ))}
            </ul>
          </Seccion>
        </div>
      )}
    </div>
  );
}

function textoHonorarios(h: Detalle['datos']['honorarios']): string {
  if (h.modalidad === 'porcentaje') return `${String(h.porcentaje_bp / 100).replace('.', ',')} % del resultado${h.asume_gastos_y_costas ? ' (el profesional asume gastos y costas)' : ''}`;
  if (h.modalidad === 'abono_mensual') return `Abono mensual de ${importe(h.monto_total, h.moneda)}`;
  if (h.modalidad === 'por_hora') return `${importe(h.valor_hora, h.moneda)} por hora`;
  return `${importe(h.monto_total, h.moneda)}${h.cuotas.length > 1 ? ` en ${String(h.cuotas.length)} pagos` : ''}`;
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-text-gray-light">{etiqueta}</dt>
      <dd className="mt-0.5 break-words text-silver">{valor || '—'}</dd>
    </div>
  );
}

function Cifra({ etiqueta, valor, detalle, tono }: { etiqueta: string; valor: string; detalle: string; tono?: 'ok' | 'alerta' }) {
  return (
    <div className={`superficie p-5 ${tono === 'alerta' ? 'border-l-2 border-l-warning' : ''}`}>
      <dt className="eyebrow">{etiqueta}</dt>
      <dd className={`mt-2 text-[24px] font-light leading-none tabular-nums ${tono === 'alerta' ? 'text-warning' : tono === 'ok' ? 'text-success' : 'text-white'}`}>{valor}</dd>
      <dd className="mt-2 text-xs text-text-gray-light">{detalle}</dd>
    </div>
  );
}

function Barra({ children }: { children: React.ReactNode }) {
  return <div className="mt-1 flex flex-wrap items-end gap-3">{children}</div>;
}

function FormPago({ moneda, onGuardar, ocupado, saldo }: { moneda: Moneda; onGuardar: (p: { fecha: string; monto: number; monto_ars?: number; medio?: string; recibo_numero?: string; notas?: string }) => void; ocupado: boolean; saldo: number }) {
  const [fecha, setFecha] = useState(hoyEnArgentina());
  const [monto, setMonto] = useState(0);
  const [montoArs, setMontoArs] = useState(0);
  const [medio, setMedio] = useState('transferencia');
  const [recibo, setRecibo] = useState('');
  return (
    <div className="mb-6">
      <Seccion titulo="Registrar un pago" descripcion="El pago se aplica a la cuota más antigua. El recibo tiene que cumplir el art. 19 de la Ley 14.967 (datos de ambos, carátula, rubro, fecha y monto, y si es parcial o total).">
        <Barra>
          <Texto etiqueta="Fecha" tipo="date" valor={fecha} onCambio={setFecha} />
          <Monto etiqueta={moneda === 'ARS' ? 'Monto' : 'Cuánto cancela'} moneda={moneda} centavos={monto} onCambio={setMonto} />
          {moneda !== 'ARS' && <Monto etiqueta={moneda === 'JUS' ? 'Pesos recibidos' : 'Pesos recibidos, si pagó en pesos'} centavos={montoArs} onCambio={setMontoArs} />}
          <Elegir etiqueta="Medio" valor={medio} onCambio={setMedio} opciones={MEDIOS} />
          <Texto etiqueta="N° de recibo" valor={recibo} onCambio={setRecibo} />
          <Button className={`${botonPrincipal} h-9`} disabled={ocupado || monto <= 0 || (moneda === 'JUS' && montoArs <= 0)} onClick={() => onGuardar({ fecha, monto, monto_ars: moneda !== 'ARS' && montoArs > 0 ? montoArs : undefined, medio, recibo_numero: recibo || undefined })}>Registrar</Button>
          {saldo > 0 && <Button variant="ghost" className={`${botonSecundario} h-9`} onClick={() => setMonto(saldo)}>Pagó todo el saldo</Button>}
        </Barra>
        {moneda !== 'ARS' && monto > 0 && montoArs > 0 && <p className="text-xs tabular-nums text-text-gray-light">Resulta {pesos(Math.round((montoArs * 100) / monto))} por {moneda === 'JUS' ? 'Jus' : 'dólar'}. En {NOMBRE_MONEDA[moneda]} se descuenta la deuda; en pesos entra a Contabilidad.</p>}
      </Seccion>
    </div>
  );
}

function FormCargo({ moneda, onGuardar, ocupado }: { moneda: Moneda; onGuardar: (q: { concepto: string; vencimiento: string | null; monto: number }) => void; ocupado: boolean }) {
  const [concepto, setConcepto] = useState('');
  const [venc, setVenc] = useState('');
  const [monto, setMonto] = useState(0);
  return (
    <div className="mb-6">
      <Seccion titulo="Agregar un cargo" descripcion="Para honorarios por hora ya liquidados, un extra pactado por escrito o una cuota más del abono.">
        <Barra>
          <Texto etiqueta="Concepto" valor={concepto} onCambio={setConcepto} />
          <Texto etiqueta="Vencimiento (opcional)" tipo="date" valor={venc} onCambio={setVenc} />
          <Monto etiqueta="Importe" moneda={moneda} centavos={monto} onCambio={setMonto} />
          <Button className={`${botonPrincipal} h-9`} disabled={ocupado || monto <= 0 || concepto.trim() === ''} onClick={() => onGuardar({ concepto, vencimiento: venc === '' ? null : venc, monto })}>Agregar</Button>
        </Barra>
      </Seccion>
    </div>
  );
}

function FormResultado({ porcentajeBp, actual, onGuardar, ocupado }: { porcentajeBp: number; actual: number | null; onGuardar: (r: number) => void; ocupado: boolean }) {
  const [monto, setMonto] = useState(actual ?? 0);
  const honorarios = Math.round((monto * porcentajeBp) / 10_000);
  return (
    <div className="mb-6">
      <Seccion titulo="Resultado del juicio" descripcion="Cargá el total que obtuvo el cliente (capital, intereses y accesorios, sin las costas a cargo de la contraparte). El sistema calcula el porcentaje pactado y lo deja a cobrar.">
        <Barra>
          <Monto etiqueta="Resultado obtenido" centavos={monto} onCambio={setMonto} />
          <p className="pb-2 text-sm tabular-nums text-silver">Honorarios ({String(porcentajeBp / 100).replace('.', ',')} %): <strong className="text-white">{pesos(honorarios)}</strong></p>
          <Button className={`${botonPrincipal} h-9`} disabled={ocupado || monto <= 0} onClick={() => onGuardar(monto)}>Calcular y guardar</Button>
        </Barra>
      </Seccion>
    </div>
  );
}

function FormEjecucion({ actual, detalle, ocupado, onGuardar }: { actual: string | null; detalle: string | null; ocupado: boolean; onGuardar: (desde: string | null, detalle?: string) => void }) {
  const [desde, setDesde] = useState(actual ?? hoyEnArgentina());
  const [det, setDet] = useState(detalle ?? '');
  return (
    <div className="mb-6">
      <Seccion titulo="Juicio de honorarios" descripcion="Anotá que se inició la ejecución. Mientras haya saldo, el contrato sale de “para intimar” y pasa a “en ejecución”. Los honorarios convenidos y su ejecución no están sujetos a mediación previa (art. 58).">
        <Barra>
          <Texto etiqueta="Inicio de la ejecución" tipo="date" valor={desde} onCambio={setDesde} />
          <Texto etiqueta="Expediente y juzgado" valor={det} onCambio={setDet} placeholder="Ej.: Expte. 55/26, Juzgado Civil y Comercial 2" />
          <Button className={`${botonPrincipal} h-9`} disabled={ocupado} onClick={() => onGuardar(desde, det || undefined)}>Guardar</Button>
          {actual && <Button variant="ghost" className={`${botonSecundario} h-9`} disabled={ocupado} onClick={() => onGuardar(null)}>Quitar la ejecución</Button>}
        </Barra>
      </Seccion>
    </div>
  );
}

function FormCosto({ actual, constancia, ocupado, onGuardar }: { actual: string | null; constancia: string | null; ocupado: boolean; onGuardar: (d: { aceptado_en: string | null; constancia?: string }) => void }) {
  const [fecha, setFecha] = useState(actual ?? hoyEnArgentina());
  const [texto, setTexto] = useState(constancia ?? '');
  return (
    <div className="mb-6">
      <Seccion titulo="Costo de cobro" descripcion="El contrato se firmó sin esa cláusula, así que hoy la comisión de Mercado Pago la paga el estudio. Si el cliente aceptó por escrito hacerse cargo, anotalo acá y guardá la constancia. No cambia el contrato ni los cupones ya emitidos.">
        <Barra>
          <Texto etiqueta="Fecha en que aceptó" tipo="date" valor={fecha} onCambio={setFecha} />
          <Texto etiqueta="Cómo lo aceptó" valor={texto} onCambio={setTexto} placeholder="Ej.: nota firmada, mensaje de WhatsApp" />
          <Button className={`${botonPrincipal} h-9`} disabled={ocupado || fecha === '' || texto.trim().length < 3} onClick={() => onGuardar({ aceptado_en: fecha, constancia: texto })}>Guardar</Button>
          {actual && <Button variant="ghost" className={`${botonSecundario} h-9`} disabled={ocupado} onClick={() => onGuardar({ aceptado_en: null })}>Quitar</Button>}
        </Barra>
      </Seccion>
    </div>
  );
}

function FormRegistro({ actual, ocupado, onGuardar }: { actual: string | null; ocupado: boolean; onGuardar: (t: string) => void }) {
  const [texto, setTexto] = useState(actual ?? '');
  return (
    <div className="mb-6">
      <Seccion titulo="Registro en el Colegio de Abogados" descripcion="A pedido de parte, el Colegio departamental registra el convenio (art. 3). Anotá la fecha y el número de inscripción.">
        <Barra>
          <Texto etiqueta="Inscripción" valor={texto} onCambio={setTexto} placeholder="Ej.: Inscripto el 05/12/2026, N° 123" />
          <Button className={`${botonPrincipal} h-9`} disabled={ocupado} onClick={() => onGuardar(texto)}>Guardar</Button>
        </Barra>
      </Seccion>
    </div>
  );
}

function FormCerrar({ moneda, ocupado, saldo, onGuardar }: { moneda: Moneda; ocupado: boolean; saldo: number; onGuardar: (m: string) => void }) {
  const [motivo, setMotivo] = useState('cumplido');
  return (
    <div className="mb-6">
      <Seccion titulo="Cerrar el contrato" descripcion={saldo > 0 ? `Todavía hay un saldo de ${importe(saldo, moneda)}: cerrar el contrato no extingue la deuda, que sigue figurando para cobrar.` : 'Se cierra el contrato. Se puede reabrir.'}>
        <Barra>
          <Elegir etiqueta="Motivo del cierre" valor={motivo} onCambio={setMotivo} opciones={MOTIVOS} />
          <Button className={`${botonPrincipal} h-9`} disabled={ocupado} onClick={() => onGuardar(motivo)}>Cerrar</Button>
        </Barra>
      </Seccion>
    </div>
  );
}

