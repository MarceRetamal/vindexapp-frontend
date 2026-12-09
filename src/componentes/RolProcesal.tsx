/**
 * Rol procesal: de qué lado del proceso estás en la causa (actora, demandada…). No es el rol profesional (particular,
 * DEAS, asesor). Sin él el sistema no puede decir de quién es cada plazo: si el proveído manda "el demandado deberá
 * depositar en cinco días", no sabe si vence para vos o si lo tiene que cumplir la otra parte.
 *
 * El campo es texto libre en el servidor, pero estas opciones son las que el motor de plazos entiende. Un valor viejo
 * que no está en la lista (por ejemplo "Iniciador") se muestra igual y se puede cambiar.
 */
export const ROLES_PROCESALES = ['Actora', 'Demandada', 'Alimentante', 'Alimentada', 'Defensa', 'Tercero'] as const;

/** Selector con el rol actual marcado. No deja desmarcar: el rol procesal es obligatorio. */
export function SelectorRolProcesal({
  valor,
  onCambio,
  deshabilitado,
  compacto,
}: {
  valor: string | null;
  onCambio: (rol: string) => void;
  deshabilitado?: boolean;
  compacto?: boolean;
}) {
  const actual = valor?.trim() ?? '';
  const opciones: string[] = [...ROLES_PROCESALES];
  if (actual !== '' && !opciones.includes(actual)) opciones.unshift(actual);
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Rol procesal">
      {opciones.map((rol) => {
        const activo = actual === rol;
        return (
          <button
            key={rol}
            type="button"
            role="radio"
            aria-checked={activo}
            disabled={deshabilitado}
            onClick={() => !activo && onCambio(rol)}
            className={`${compacto ? 'h-7 px-2.5' : 'h-8 px-3'} rounded-sharp border text-xs transition-colors disabled:opacity-50 ${activo ? 'border-silver bg-silver font-bold text-structural-black' : 'border-line text-silver-deep hover:border-silver-deep hover:text-white'}`}
          >
            {rol}
          </button>
        );
      })}
    </div>
  );
}

/** Aviso chico para listas: el expediente todavía no dice de qué lado estás. */
export function InsigniaSinRolProcesal() {
  return (
    <span className="inline-flex h-5 shrink-0 items-center rounded-sharp border border-warning/50 px-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-warning" title="Marcá de qué lado estás en esta causa">
      Sin rol procesal
    </span>
  );
}
