import { createBrowserRouter } from "react-router-dom";


import MainLayout from "@/components/layout/MainLayout";
import { RotaComPermissao, RotaSoAdmin } from "@/modules/permissoes/Pode";
import ProtectedRoute from "@/routes/protectRoutes";
import { RouteError } from "@/components/RouteError";
import { ErrorFallback } from "@/components/ErrorFallback";


import Dashboard from "@/pages/Dashboard";
import Machines from "@/pages/Machines";
import Sector from "@/pages/Sector";
import User from "@/pages/User";
import Partner from "@/pages/Partner";

import MachineDetails from "@/pages/Mantenance";
import Login from "@/pages/Login";

import OrdemServicoDetails from "@/pages/OrdemServico";
import Reports from "@/pages/Relatorio";
import Monitoring from "@/pages/Monitoring";
import MonitoringLayout from "@/pages/Monitoring/MonitoringLayout";
import MonitoringRelatorios from "@/pages/Monitoring/Relatorios";
import MonitoringAdicionarMaquinas from "@/pages/Monitoring/AdicionarMaquinas";
import Empresas from "@/pages/Empresas";
import TrocarSenha from "@/pages/TrocarSenha";
import Vitrine from "@/pages/Vitrine";



export const router = createBrowserRouter([


  // 🔐 ROTA PÚBLICA
  {
    path: "/login",
    element: <Login />,
    errorElement: <RouteError />,
  },


  // primeiro acesso (senha temporária): fora do layout, o sistema só libera depois de trocar
  {
    path: "/trocar-senha",
    element: <TrocarSenha />,
    errorElement: <RouteError />,
  },


  // Modo vitrine: tela cheia de verdade, sem menu/sidebar do sistema — por
  // isso fica fora do MainLayout, mas ainda exige login + permissão.
  {
    path: "/monitoring/vitrine/:id",
    element: (
      <ProtectedRoute>
        <RotaComPermissao permissao="monitoramento.ver">
          <Vitrine />
        </RotaComPermissao>
      </ProtectedRoute>
    ),
    errorElement: <RouteError />,
  },


  // 🔒 ROTAS PROTEGIDAS
  // errorElement aqui cobre TODAS as rotas filhas (machines, monitoring,
  // sector...) — nenhuma delas precisa da própria, o erro sobe até aqui
  {
    path: "/",

    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteError />,


    children: [

      {
        index: true,
        element: <Dashboard />,
      },


      {
        path: "machines",
        element: (
          <RotaComPermissao permissao="maquinas.ver">
            <Machines />
          </RotaComPermissao>
        ),
      },


      {
        path: "monitoring",
        element: (
          <RotaComPermissao permissao="monitoramento.ver">
            <MonitoringLayout />
          </RotaComPermissao>
        ),
        children: [
          { index: true, element: <Monitoring /> },
          { path: "relatorios", element: <MonitoringRelatorios /> },
          {
            path: "maquinas",
            element: (
              <RotaComPermissao permissao="monitoramento.configurar_limites">
                <MonitoringAdicionarMaquinas />
              </RotaComPermissao>
            ),
          },
        ],
      },


      {
        path: "machines/:id",
        element: (
          <RotaComPermissao permissao="maquinas.ver">
            <MachineDetails />
          </RotaComPermissao>
        ),
      },


      {
        path: "ordens-servico/:id",
        element: (
          <RotaComPermissao qualquer={["os.ver", "os.ver_proprias"]}>
            <OrdemServicoDetails />
          </RotaComPermissao>
        ),
      },


      {
        path: "sector",
        element: (
          <RotaComPermissao permissao="setores.ver">
            <Sector />
          </RotaComPermissao>
        ),
      },


      {
        path: "partner",
        element: (
          <RotaComPermissao permissao="parceiros.ver">
            <Partner />
          </RotaComPermissao>
        ),
      },


      {
        path: "user",
        element: (
          <RotaComPermissao permissao="usuarios.ver">
            <User />
          </RotaComPermissao>
        ),
      },
      {
        path: "admin/empresas",
        element: (
          <RotaSoAdmin>
            <Empresas />
          </RotaSoAdmin>
        ),
      },

       {
        path: "reports",
        element: (
          <RotaComPermissao permissao="relatorios.ver">
            <Reports />
          </RotaComPermissao>
        ),
      },

      // qualquer link quebrado/digitado errado dentro do sistema logado cai
      // aqui — igual a tela de erro, mantendo a cara do sistema em vez do
      // "404" genérico do navegador/React Router
      {
        path: "*",
        element: <ErrorFallback mensagem="Página não encontrada (404)." />,
      },

    ],

  },

]);