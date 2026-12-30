import { useState } from 'react';
import { Button } from '@/componentes/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/componentes/ui/dialog';
import { ErrorBanner } from '../ErrorBanner';
import { Texto, botonPrincipal, botonSecundario } from '../contratos/campos';

/** Anular pide el motivo: lo anulado no se borra, queda a la vista con la explicación. */
export function BotonAnular({ descripcion, explicacion = 'Deja de sumar, pero sigue en el libro con el motivo. Si el dato estaba mal, anulalo y cargalo de nuevo.', anular, alAnular }: { descripcion: string; explicacion?: string; anular: (motivo: string) => Promise<unknown>; alAnular: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmar() {
    setOcupado(true);
    setError(null);
    try {
      await anular(motivo.trim());
      setAbierto(false);
      setMotivo('');
      alAnular();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo anular.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <Button type="button" variant="ghost" size="sm" className="rounded-sharp border border-line text-text-gray-light hover:border-warning hover:text-warning" onClick={() => setAbierto(true)}>
        Anular
      </Button>
      <Dialog open={abierto} onOpenChange={(v) => !ocupado && setAbierto(v)}>
        <DialogContent className="border border-line bg-graphite sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white">Anular {descripcion}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-silver">{explicacion}</p>
          {error && <ErrorBanner message={error} />}
          <Texto etiqueta="Motivo" valor={motivo} onCambio={setMotivo} placeholder="Ej.: importe equivocado" />
          <DialogFooter className="border-line bg-transparent">
            <Button type="button" className={botonPrincipal} disabled={ocupado || motivo.trim().length < 3} onClick={() => void confirmar()}>
              {ocupado ? 'Anulando…' : 'Anular'}
            </Button>
            <Button type="button" variant="ghost" className={botonSecundario} disabled={ocupado} onClick={() => setAbierto(false)}>
              Volver
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
