import { createBrowserRouter } from 'react-router';
import { Layout } from './componentes/Layout';
import { Dashboard } from './paginas/Dashboard';
import { Clientes } from './paginas/Clientes';
import { ClienteDetalle } from './paginas/ClienteDetalle';
import { Expedientes } from './paginas/Expedientes';
import { ExpedienteDetalle } from './paginas/ExpedienteDetalle';
import { Presupuestos } from './paginas/Presupuestos';
import { Agenda } from './paginas/Agenda';
import { Liquidaciones } from './paginas/Liquidaciones';
import { Reportes } from './paginas/Reportes';
import { Novedades } from './paginas/Novedades';
import { Tareas } from './paginas/Tareas';
import { Plazos } from './paginas/Plazos';
import { Configuracion } from './paginas/Configuracion';
import { Jurisprudencia } from './paginas/Jurisprudencia';
import { WhatsApp } from './paginas/WhatsApp';
import { Asistente } from './paginas/Asistente';
import { Contratos } from './paginas/Contratos';
import { Contabilidad } from './paginas/Contabilidad';
import { CuponHoja } from './paginas/CuponHoja';
import { ContratoForm } from './paginas/ContratoForm';
import { ContratoDetalle } from './paginas/ContratoDetalle';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'novedades', element: <Novedades /> },
      { path: 'tareas', element: <Tareas /> },
      { path: 'plazos', element: <Plazos /> },
      { path: 'clientes', element: <Clientes /> },
      { path: 'clientes/:id', element: <ClienteDetalle /> },
      { path: 'expedientes', element: <Expedientes /> },
      { path: 'expedientes/:id', element: <ExpedienteDetalle /> },
      { path: 'presupuestos', element: <Presupuestos /> },
      { path: 'agenda', element: <Agenda /> },
      { path: 'liquidaciones', element: <Liquidaciones /> },
      { path: 'reportes', element: <Reportes /> },
      { path: 'configuracion', element: <Configuracion /> },
      { path: 'jurisprudencia', element: <Jurisprudencia /> },
      { path: 'whatsapp', element: <WhatsApp /> },
      { path: 'asistente', element: <Asistente /> },
      { path: 'contabilidad', element: <Contabilidad /> },
      { path: 'contabilidad/cupones/:id', element: <CuponHoja /> },
      { path: 'contratos', element: <Contratos /> },
      { path: 'contratos/nuevo', element: <ContratoForm /> },
      { path: 'contratos/:id', element: <ContratoDetalle /> },
      { path: 'contratos/:id/editar', element: <ContratoForm /> },
    ],
  },
]);