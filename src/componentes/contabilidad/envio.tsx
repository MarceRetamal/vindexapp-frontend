import { useState } from 'react';
import { Button } from '@/componentes/ui/button';
import { botonPrincipal, botonSecundario } from '../contratos/campos';

export function Botones({ ocupado, deshabilitado, texto = 'Guardar', onGuardar, onCerrar }: { texto?: string; ocupado: boolean; deshabilitado: boolean; onGuardar: () => void; onCerrar: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" className={`${botonPrincipal} h-9`} disabled={ocupado || deshabilitado} onClick={onGuardar}>
        {ocupado ? 'Guardando…' : texto}
      </Button>
      <Button type="button" variant="ghost" className={`${botonSecundario} h-9`} disabled={ocupado} onClick={onCerrar}>
        Cancelar
      </Button>
    </div>
  );
}

/** Envío de un formulario: evita el doble clic y muestra el error de la API. */
export function useEnvio(alTerminar: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  async function enviar(accion: () => Promise<unknown>) {
    setOcupado(true);
    setError(null);
    try {
      await accion();
      alTerminar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
      setOcupado(false);
    }
  }
  return { error, setError, ocupado, setOcupado, enviar };
}
