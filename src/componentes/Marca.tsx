import isotipo from '@/assets/marca/isotipo.png';
import isologo from '@/assets/marca/isologo.png';

/*
 * Elementos de marca (manual de identidad VINDEX LEGAL, edición 2026).
 *
 * Los archivos del logo traen fondo casi negro (no exactamente #07090C). `mix-blend-lighten` deja pasar solo
 * lo más claro entre la imagen y el fondo, así el isotipo se apoya sobre el Negro Estructural sin que se
 * dibuje un recuadro. Por eso estos componentes tienen que ir siempre sobre fondo Negro Estructural.
 */

/** Isotipo "V" cromado aislado, para formatos reducidos. */
export function Isotipo({ tamano = 40, className = '' }: { tamano?: number; className?: string }) {
  return (
    <img
      src={isotipo}
      alt=""
      width={tamano}
      height={tamano}
      className={`mix-blend-lighten select-none ${className}`}
      draggable={false}
    />
  );
}

/** Wordmark en tipografía de marca: VINDEX en Black, LEGAL en Light, mayúsculas con tracking amplio. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <div className={`leading-none ${className}`} aria-label="VINDEX LEGAL">
      <div className="text-[17px] font-black uppercase tracking-[0.34em] text-white">Vindex</div>
      <div className="mt-1.5 text-[9px] font-light uppercase tracking-[0.62em] text-silver">Legal</div>
    </div>
  );
}

/**
 * Pantalla completa de marca (arranque, error de sesión): escena en Negro Estructural con luz de plata
 * difusa y un panel de vidrio esmerilado con el isologo. El ingreso lo resuelve Cloudflare Access fuera de la
 * app; esta pantalla es lo que se ve mientras se verifica la sesión o cuando falla.
 */
export function PantallaMarca({
  titulo,
  detalle,
  error = false,
  onReintentar,
}: {
  titulo: string;
  detalle?: string;
  error?: boolean;
  onReintentar?: () => void;
}) {
  return (
    <div className="vx-escena">
      <div className="vx-luz vx-luz-a" aria-hidden />
      <div className="vx-luz vx-luz-b" aria-hidden />
      <div className="vx-reja" aria-hidden />
      <div className="vx-grano" aria-hidden />

      <main className="vx-centro">
        <section className="vx-vidrio aparecer" role={error ? 'alert' : 'status'} aria-live="polite">
          <span className="vx-brillo" aria-hidden />
          <img
            src={isologo}
            alt="VINDEX LEGAL"
            width={128}
            className="vx-logo select-none"
            draggable={false}
          />
          <div className="vx-filete" aria-hidden />
          <p className="vx-kicker">{error ? 'Acceso interrumpido' : 'Acceso al sistema'}</p>
          <h1 className="vx-titulo">{titulo}</h1>
          {detalle && <p className="vx-detalle">{detalle}</p>}
          {error ? (
            <button type="button" className="vx-boton" onClick={onReintentar ?? (() => window.location.reload())}>
              Reintentar
            </button>
          ) : (
            <div className="vx-carga" aria-hidden>
              <span />
            </div>
          )}
        </section>
        <p className="vx-pie">Estudio Jurídico · La Plata · Acceso restringido</p>
      </main>
    </div>
  );
}
