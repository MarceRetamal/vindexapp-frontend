import { PlusIcon, Trash2Icon } from 'lucide-react';
import type { Causa, Persona, Profesional } from '../../api/contratos';
import type { Cliente } from '../../api/cliente';
import type { Expediente } from '../../api/expedientes';
import { Button } from '@/componentes/ui/button';
import { personaVacia } from '../../lib/contratos';
import { AreaTexto, Casilla, Elegir, Texto, botonSecundario } from './campos';

function Tarjeta({ titulo, onQuitar, children }: { titulo: string; onQuitar?: () => void; children: React.ReactNode }) {
  return (
    <div className="rounded-sharp border border-line p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white">{titulo}</h3>
        {onQuitar && (
          <button type="button" onClick={onQuitar} className="flex items-center gap-1 text-xs text-text-gray-light hover:text-warning" aria-label={`Quitar ${titulo}`}>
            <Trash2Icon className="size-3.5" aria-hidden />
            Quitar
          </button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function PersonaCampos({
  titulo, valor, onCambio, onQuitar, clientes,
}: {
  titulo: string;
  valor: Persona;
  onCambio: (p: Persona) => void;
  onQuitar?: () => void;
  clientes?: Cliente[];
}) {
  const set = <K extends keyof Persona>(k: K, v: Persona[K]) => onCambio({ ...valor, [k]: v });
  const juridica = valor.tipo === 'juridica';
  return (
    <Tarjeta titulo={titulo} onQuitar={onQuitar}>
      {clientes && clientes.length > 0 && (
        <Elegir
          className="sm:col-span-2"
          etiqueta="Cargar los datos de un cliente existente"
          valor={valor.cliente_id}
          onCambio={(id) => {
            const c = clientes.find((x) => x.id === id);
            if (!c) return onCambio({ ...valor, cliente_id: '' });
            onCambio({ ...valor, cliente_id: c.id, nombre: c.nombre, apellido: c.apellido, dni: c.dni ?? '', domicilio: c.domicilio ?? '', localidad: c.localidad ?? '', email: c.email ?? '', telefono: c.whatsapp ?? c.telefono_fijo ?? '' });
          }}
          opciones={[{ valor: '', texto: 'Cargar a mano' }, ...clientes.map((c) => ({ valor: c.id, texto: `${c.apellido}, ${c.nombre}${c.dni ? ` (DNI ${c.dni})` : ''}` }))]}
        />
      )}
      <Elegir etiqueta="Tipo de persona" valor={valor.tipo} onCambio={(v) => set('tipo', v)} opciones={[{ valor: 'fisica', texto: 'Persona humana' }, { valor: 'juridica', texto: 'Persona jurídica' }]} />
      {juridica ? (
        <>
          <Texto etiqueta="Razón social" valor={valor.razon_social} onCambio={(v) => set('razon_social', v)} />
          <Texto etiqueta="CUIT" valor={valor.cuit} onCambio={(v) => set('cuit', v)} />
          <Texto className="sm:col-span-2" etiqueta="Representante y carácter" valor={valor.representante} onCambio={(v) => set('representante', v)} placeholder="Ej.: Juan Pérez, DNI 20.123.456, en su carácter de presidente" />
        </>
      ) : (
        <>
          <Texto etiqueta="Nombre" valor={valor.nombre} onCambio={(v) => set('nombre', v)} />
          <Texto etiqueta="Apellido" valor={valor.apellido} onCambio={(v) => set('apellido', v)} />
          <Texto etiqueta="DNI" valor={valor.dni} onCambio={(v) => set('dni', v)} />
          <Texto etiqueta="CUIL / CUIT" valor={valor.cuit} onCambio={(v) => set('cuit', v)} />
          <Texto etiqueta="Nacionalidad" valor={valor.nacionalidad} onCambio={(v) => set('nacionalidad', v)} />
          <Texto etiqueta="Estado civil" valor={valor.estado_civil} onCambio={(v) => set('estado_civil', v)} placeholder="soltero/a, casado/a…" />
        </>
      )}
      <Texto etiqueta={juridica ? 'Domicilio legal' : 'Domicilio real'} valor={valor.domicilio} onCambio={(v) => set('domicilio', v)} />
      <Texto etiqueta="Localidad" valor={valor.localidad} onCambio={(v) => set('localidad', v)} />
      <Texto etiqueta="Correo electrónico" valor={valor.email} onCambio={(v) => set('email', v)} tipo="email" />
      <Texto etiqueta="Teléfono" valor={valor.telefono} onCambio={(v) => set('telefono', v)} />
      <Texto
        className="sm:col-span-2"
        etiqueta="Carácter en que actúa"
        valor={valor.caracter}
        onCambio={(v) => set('caracter', v)}
        ayuda='Por derecho propio, o "en representación de su hijo menor …" si corresponde.'
      />
    </Tarjeta>
  );
}

export function ListaPersonas({
  personas, onCambio, tituloItem, clientes, minimo = 0, textoAgregar,
}: {
  personas: Persona[];
  onCambio: (p: Persona[]) => void;
  tituloItem: string;
  clientes?: Cliente[];
  minimo?: number;
  textoAgregar: string;
}) {
  return (
    <>
      {personas.map((p, i) => (
        <PersonaCampos
          key={i}
          titulo={`${tituloItem} ${String(i + 1)}`}
          valor={p}
          clientes={clientes}
          onCambio={(nuevo) => onCambio(personas.map((x, j) => (j === i ? nuevo : x)))}
          onQuitar={personas.length > minimo ? () => onCambio(personas.filter((_, j) => j !== i)) : undefined}
        />
      ))}
      <div>
        <Button type="button" variant="ghost" size="sm" className={botonSecundario} onClick={() => onCambio([...personas, personaVacia()])}>
          <PlusIcon className="mr-1.5 size-3.5" aria-hidden />
          {textoAgregar}
        </Button>
      </div>
    </>
  );
}

export function ProfesionalCampos({ titulo, valor, onCambio, onQuitar }: { titulo: string; valor: Profesional; onCambio: (p: Profesional) => void; onQuitar?: () => void }) {
  const set = <K extends keyof Profesional>(k: K, v: Profesional[K]) => onCambio({ ...valor, [k]: v });
  return (
    <Tarjeta titulo={titulo} onQuitar={onQuitar}>
      <Texto etiqueta="Nombre" valor={valor.nombre} onCambio={(v) => set('nombre', v)} />
      <Texto etiqueta="Apellido" valor={valor.apellido} onCambio={(v) => set('apellido', v)} />
      <Elegir etiqueta="Título" valor={valor.titulo} onCambio={(v) => set('titulo', v)} opciones={[{ valor: 'abogado', texto: 'Abogado' }, { valor: 'abogada', texto: 'Abogada' }, { valor: 'abogado/a', texto: 'Abogado/a' }]} />
      <Texto etiqueta="DNI" valor={valor.dni} onCambio={(v) => set('dni', v)} />
      <Texto etiqueta="CUIT" valor={valor.cuit} onCambio={(v) => set('cuit', v)} />
      <Texto etiqueta="Condición frente al IVA" valor={valor.condicion_iva} onCambio={(v) => set('condicion_iva', v)} placeholder="Responsable Monotributo…" />
      <Texto etiqueta="Matrícula (tomo y folio)" valor={valor.matricula} onCambio={(v) => set('matricula', v)} placeholder="Tomo LXVI, Folio 263" ayuda="Obligatoria: es nulo el contrato celebrado por un abogado no matriculado (Ley 14.967, art. 5, a)." />
      <Texto etiqueta="Colegio" valor={valor.colegio} onCambio={(v) => set('colegio', v)} />
      <Texto etiqueta="Domicilio procesal / legal" valor={valor.domicilio_procesal} onCambio={(v) => set('domicilio_procesal', v)} />
      <Texto etiqueta="Correo electrónico" valor={valor.email} onCambio={(v) => set('email', v)} tipo="email" />
    </Tarjeta>
  );
}

export function CausaCampos({ titulo, valor, onCambio, onQuitar, expedientes }: { titulo: string; valor: Causa; onCambio: (c: Causa) => void; onQuitar?: () => void; expedientes: Expediente[] }) {
  const set = <K extends keyof Causa>(k: K, v: Causa[K]) => onCambio({ ...valor, [k]: v });
  return (
    <Tarjeta titulo={titulo} onQuitar={onQuitar}>
      {expedientes.length > 0 && (
        <Elegir
          className="sm:col-span-2"
          etiqueta="Cargar los datos de un expediente"
          valor={valor.expediente_id}
          onCambio={(id) => {
            const e = expedientes.find((x) => x.id === id);
            if (!e) return onCambio({ ...valor, expediente_id: '' });
            onCambio({ ...valor, expediente_id: e.id, caratula: e.caratula, numero: e.numero ?? '', organismo: e.juzgado ?? '', departamento_judicial: e.departamento ?? '', fuero: e.fuero ?? '', a_iniciar: false });
          }}
          opciones={[{ valor: '', texto: 'Cargar a mano' }, ...expedientes.map((e) => ({ valor: e.id, texto: `${e.caratula}${e.numero ? ` (${e.numero})` : ''}` }))]}
        />
      )}
      <Casilla valor={valor.a_iniciar} onCambio={(v) => set('a_iniciar', v)} ayuda="Se describe qué se va a iniciar en lugar de la carátula y el número.">
        Todavía no se inició
      </Casilla>
      <div className="sm:col-span-2" />
      {valor.a_iniciar ? (
        <div className="sm:col-span-2">
          <AreaTexto etiqueta="Qué se va a iniciar" valor={valor.descripcion} onCambio={(v) => set('descripcion', v)} placeholder="Ej.: demanda de daños y perjuicios por accidente de tránsito ocurrido el 10/03/2026" />
        </div>
      ) : (
        <>
          <Texto className="sm:col-span-2" etiqueta="Carátula" valor={valor.caratula} onCambio={(v) => set('caratula', v)} />
          <Texto etiqueta="Número de expediente" valor={valor.numero} onCambio={(v) => set('numero', v)} />
          <Texto etiqueta="Juzgado u organismo" valor={valor.organismo} onCambio={(v) => set('organismo', v)} />
          <Texto etiqueta="Departamento judicial" valor={valor.departamento_judicial} onCambio={(v) => set('departamento_judicial', v)} />
          <Texto etiqueta="Fuero" valor={valor.fuero} onCambio={(v) => set('fuero', v)} />
        </>
      )}
    </Tarjeta>
  );
}
