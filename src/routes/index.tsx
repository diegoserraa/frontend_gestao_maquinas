import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter } from "react-router-dom";


import MainLayout from "@/components/layout/MainLayout";
import { RotaComPermissao, RotaSoAdmin } from "@/modules/permissoes/Pode";
import ProtectedRoute from "@/routes/protectRoutes";
import { RouteError } from "@/components/RouteError";
import { ErrorFallback } from "@/components/ErrorFallback";
import { PageLoading } from "@/components/PageLoading";


// Login, trocar senha e o Dashboard (primeira tela depois de logar) ficam
// FORA do lazy de propósito — são as primeiras telas que a pessoa vê, têm
// que aparecer na hora. O resto só carrega o código quando a pessoa de
// fato navega pra lá, em vez de tudo (inclusive telas de admin que a
// maioria nunca abre) ir no mesmo pacote carregado no primeiro acesso.
import Dashboard from "@/pages/Dashboard";
import Login from "@/pages/Login";
import TrocarSenha from "@/pages/TrocarSenha";

const Machines = lazy(() => import("@/pages/Machines"));
const ManutencaoLayout = lazy(() => import("@/pages/Machines/ManutencaoLayout"));
const RelatorioManutencao = lazy(() => import("@/pages/Machines/Relatorio"));
const Sector = lazy(() => import("@/pages/Sector"));
const User = lazy(() => import("@/pages/User"));
const Partner = lazy(() => import("@/pages/Partner"));
const MachineDetails = lazy(() => import("@/pages/Mantenance"));
const OrdemServicoDetails = lazy(() => import("@/pages/OrdemServico"));
const Monitoring = lazy(() => import("@/pages/Monitoring"));
const MonitoringLayout = lazy(() => import("@/pages/Monitoring/MonitoringLayout"));
const MonitoringRelatorios = lazy(() => import("@/pages/Monitoring/Relatorios"));
const MonitoringAlertas = lazy(() => import("@/pages/Monitoring/Alertas"));
const MonitoringAdicionarMaquinas = lazy(() => import("@/pages/Monitoring/AdicionarMaquinas"));
const Empresas = lazy(() => import("@/pages/Empresas"));
const Planos = lazy(() => import("@/pages/Planos"));
const ContatosSite = lazy(() => import("@/pages/ContatosSite"));
const Vitrine = lazy(() => import("@/pages/Vitrine"));
const InspecaoLayout = lazy(() => import("@/pages/Inspecao/InspecaoLayout"));
const InspecaoHistorico = lazy(() => import("@/pages/Inspecao"));
const InspecaoModelos = lazy(() => import("@/pages/Inspecao/Modelos"));
const InspecaoMaquinas = lazy(() => import("@/pages/Inspecao/Maquinas"));
const InspecaoRelatorio = lazy(() => import("@/pages/Inspecao/Relatorio"));
const EpiLayout = lazy(() => import("@/pages/Epi/EpiLayout"));
const EpiHistorico = lazy(() => import("@/pages/Epi"));
const EpiColaboradores = lazy(() => import("@/pages/Epi/Colaboradores"));
const EpiCatalogo = lazy(() => import("@/pages/Epi/Catalogo"));
const EpiColaboradorPerfil = lazy(() => import("@/pages/Epi/ColaboradorPerfil"));
const EpiGrupos = lazy(() => import("@/pages/Epi/Grupos"));
const EpiConformidade = lazy(() => import("@/pages/Epi/Conformidade"));
const EpiRelatorio = lazy(() => import("@/pages/Epi/Relatorio"));
const ConfiguracoesManutencao = lazy(() => import("@/pages/Configuracoes/Manutencao"));
const ConfiguracoesMonitoramento = lazy(() => import("@/pages/Configuracoes/Monitoramento"));
const ConfiguracoesDashboard = lazy(() => import("@/pages/Configuracoes/Dashboard"));

/** Envolve uma rota lazy com o fallback de carregamento — evita repetir o
 * mesmo <Suspense> em cada uma das entradas abaixo. */
function comCarregamento(children: ReactNode) {
  return <Suspense fallback={<PageLoading />}>{children}</Suspense>;
}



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
          {comCarregamento(<Vitrine />)}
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
          <RotaComPermissao permissao="maquinas.ver" modulo="os">
            {comCarregamento(<ManutencaoLayout />)}
          </RotaComPermissao>
        ),
        children: [
          { index: true, element: comCarregamento(<Machines />) },
          {
            path: "parceiros",
            element: (
              <RotaComPermissao permissao="parceiros.ver">
                {comCarregamento(<Partner />)}
              </RotaComPermissao>
            ),
          },
          {
            path: "relatorio",
            element: (
              <RotaComPermissao permissao="relatorios.ver">
                {comCarregamento(<RelatorioManutencao />)}
              </RotaComPermissao>
            ),
          },
          {
            path: "configuracoes",
            element: (
              <RotaComPermissao permissao="configuracoes.ver">
                {comCarregamento(<ConfiguracoesManutencao />)}
              </RotaComPermissao>
            ),
          },
        ],
      },


      {
        path: "monitoring",
        element: (
          <RotaComPermissao permissao="monitoramento.ver">
            {comCarregamento(<MonitoringLayout />)}
          </RotaComPermissao>
        ),
        children: [
          { index: true, element: comCarregamento(<Monitoring />) },
          { path: "relatorios", element: comCarregamento(<MonitoringRelatorios />) },
          {
            path: "alertas",
            element: (
              <RotaComPermissao permissao="relatorios.ver">
                {comCarregamento(<MonitoringAlertas />)}
              </RotaComPermissao>
            ),
          },
          {
            path: "maquinas",
            element: (
              <RotaComPermissao permissao="monitoramento.configurar_limites">
                {comCarregamento(<MonitoringAdicionarMaquinas />)}
              </RotaComPermissao>
            ),
          },
          {
            path: "configuracoes",
            element: (
              <RotaComPermissao permissao="configuracoes.ver">
                {comCarregamento(<ConfiguracoesMonitoramento />)}
              </RotaComPermissao>
            ),
          },
        ],
      },


      {
        path: "inspecao",
        element: (
          <RotaComPermissao permissao="inspecao.ver">
            {comCarregamento(<InspecaoLayout />)}
          </RotaComPermissao>
        ),
        children: [
          { index: true, element: comCarregamento(<InspecaoHistorico />) },
          {
            path: "modelos",
            element: (
              <RotaComPermissao permissao="inspecao.configurar_modelos">
                {comCarregamento(<InspecaoModelos />)}
              </RotaComPermissao>
            ),
          },
          {
            path: "maquinas",
            element: (
              <RotaComPermissao permissao="inspecao.configurar_modelos">
                {comCarregamento(<InspecaoMaquinas />)}
              </RotaComPermissao>
            ),
          },
          {
            path: "relatorio",
            element: (
              <RotaComPermissao permissao="relatorios.ver">
                {comCarregamento(<InspecaoRelatorio />)}
              </RotaComPermissao>
            ),
          },
        ],
      },


      {
        path: "epi",
        element: (
          <RotaComPermissao permissao="epi.ver">
            {comCarregamento(<EpiLayout />)}
          </RotaComPermissao>
        ),
        children: [
          { index: true, element: comCarregamento(<EpiHistorico />) },
          {
            path: "colaboradores",
            element: (
              <RotaComPermissao permissao="epi.gerenciar_cadastro">
                {comCarregamento(<EpiColaboradores />)}
              </RotaComPermissao>
            ),
          },
          {
            path: "catalogo",
            element: (
              <RotaComPermissao permissao="epi.gerenciar_cadastro">
                {comCarregamento(<EpiCatalogo />)}
              </RotaComPermissao>
            ),
          },
          {
            path: "grupos",
            element: (
              <RotaComPermissao permissao="epi.gerenciar_cadastro">
                {comCarregamento(<EpiGrupos />)}
              </RotaComPermissao>
            ),
          },
          { path: "conformidade", element: comCarregamento(<EpiConformidade />) },
          { path: "relatorio", element: comCarregamento(<EpiRelatorio />) },
        ],
      },
      {
        // fora do EpiLayout (sem a barra de abas) de propósito: é uma tela de
        // detalhe, não mais uma aba do módulo
        path: "epi/colaboradores/:id",
        element: (
          <RotaComPermissao permissao="epi.gerenciar_cadastro">
            {comCarregamento(<EpiColaboradorPerfil />)}
          </RotaComPermissao>
        ),
      },


      {
        path: "machines/:id",
        element: (
          <RotaComPermissao permissao="maquinas.ver">
            {comCarregamento(<MachineDetails />)}
          </RotaComPermissao>
        ),
      },


      {
        path: "ordens-servico/:id",
        element: (
          <RotaComPermissao qualquer={["os.ver", "os.ver_proprias"]}>
            {comCarregamento(<OrdemServicoDetails />)}
          </RotaComPermissao>
        ),
      },


      {
        path: "sector",
        element: (
          <RotaComPermissao permissao="setores.ver">
            {comCarregamento(<Sector />)}
          </RotaComPermissao>
        ),
      },


      {
        path: "configuracoes",
        element: (
          <RotaComPermissao permissao="configuracoes.ver">
            {comCarregamento(<ConfiguracoesDashboard />)}
          </RotaComPermissao>
        ),
      },


      {
        path: "user",
        element: (
          <RotaComPermissao permissao="usuarios.ver">
            {comCarregamento(<User />)}
          </RotaComPermissao>
        ),
      },
      {
        path: "admin/empresas",
        element: (
          <RotaSoAdmin>
            {comCarregamento(<Empresas />)}
          </RotaSoAdmin>
        ),
      },

      {
        path: "admin/planos",
        element: (
          <RotaSoAdmin>
            {comCarregamento(<Planos />)}
          </RotaSoAdmin>
        ),
      },

      {
        path: "admin/contatos-site",
        element: (
          <RotaSoAdmin>
            {comCarregamento(<ContatosSite />)}
          </RotaSoAdmin>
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