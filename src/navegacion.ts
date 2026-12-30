import {
  BellIcon,
  CalculatorIcon,
  CalendarDaysIcon,
  ChartColumnIcon,
  FileSignatureIcon,
  FileTextIcon,
  FolderOpenIcon,
  HourglassIcon,
  LayoutDashboardIcon,
  MessageCircleIcon,
  ScaleIcon,
  SettingsIcon,
  SparklesIcon,
  SquareCheckBigIcon,
  UsersIcon,
  WalletIcon,
  type LucideIcon,
} from 'lucide-react';
import { sesionActual } from './api/whoami';

export interface Seccion {
  ruta: string;
  etiqueta: string;
  icono: LucideIcon;
  grupo: 'Hoy' | 'Causas' | 'Estudio';
  /** Solo la ve el titular. La API lo exige igual: esto es para no mostrar una puerta cerrada. */
  soloTitular?: boolean;
}

/** Secciones del panel, agrupadas por cómo se usan: lo del día, el trabajo sobre las causas y la gestión del estudio. */
const TODAS: Seccion[] = [
  { ruta: '/', etiqueta: 'Mi día', icono: LayoutDashboardIcon, grupo: 'Hoy' },
  { ruta: '/novedades', etiqueta: 'Novedades', icono: BellIcon, grupo: 'Hoy' },
  { ruta: '/whatsapp', etiqueta: 'WhatsApp', icono: MessageCircleIcon, grupo: 'Hoy' },
  { ruta: '/tareas', etiqueta: 'Tareas', icono: SquareCheckBigIcon, grupo: 'Hoy' },
  { ruta: '/agenda', etiqueta: 'Agenda', icono: CalendarDaysIcon, grupo: 'Hoy' },
  { ruta: '/expedientes', etiqueta: 'Expedientes', icono: FolderOpenIcon, grupo: 'Causas' },
  { ruta: '/clientes', etiqueta: 'Clientes', icono: UsersIcon, grupo: 'Causas' },
  { ruta: '/plazos', etiqueta: 'Plazos', icono: HourglassIcon, grupo: 'Causas' },
  { ruta: '/jurisprudencia', etiqueta: 'Jurisprudencia', icono: ScaleIcon, grupo: 'Causas' },
  { ruta: '/asistente', etiqueta: 'Asistente IA', icono: SparklesIcon, grupo: 'Causas' },
  { ruta: '/presupuestos', etiqueta: 'Presupuestos', icono: FileTextIcon, grupo: 'Estudio' },
  { ruta: '/contratos', etiqueta: 'Contratos', icono: FileSignatureIcon, grupo: 'Estudio' },
  { ruta: '/contabilidad', etiqueta: 'Contabilidad', icono: WalletIcon, grupo: 'Estudio', soloTitular: true },
  { ruta: '/liquidaciones', etiqueta: 'Liquidaciones', icono: CalculatorIcon, grupo: 'Estudio' },
  { ruta: '/reportes', etiqueta: 'Reportes', icono: ChartColumnIcon, grupo: 'Estudio' },
  { ruta: '/configuracion', etiqueta: 'Configuración', icono: SettingsIcon, grupo: 'Estudio' },
];

export function secciones(): Seccion[] {
  const titular = sesionActual().usuario?.rol === 'titular';
  return TODAS.filter((s) => titular || !s.soloTitular);
}

export const GRUPOS: Seccion['grupo'][] = ['Hoy', 'Causas', 'Estudio'];

/** Evento para abrir la paleta de búsqueda desde cualquier botón. */
export const EVENTO_PALETA = 'vindex:abrir-paleta';
