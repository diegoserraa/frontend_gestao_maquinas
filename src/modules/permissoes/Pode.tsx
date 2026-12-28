import { useEffect, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { notify } from "@/lib/notify";
import { usePermissoes } from "./usePermissoes";

type Props = {
  /** precisa desta permissão */
  permissao?: string;
  /** ou de qualquer uma destas */
  qualquer?: string[];
  /** e a empresa precisa ter este módulo opcional contratado/ativo */
  modulo?: string;
  /** ou, se a tela mistura conteúdo de mais de um módulo, qualquer um destes */
  moduloQualquer?: string[];
  children: ReactNode;
  /** o que mostrar quando não pode (padrão: nada) */
  fallback?: ReactNode;
};

/** Mostra o conteúdo só se o usuário tiver a permissão. */
export function Pode({ permissao, qualquer, modulo, moduloQualquer, children, fallback = null }: Props) {
  const { pode, podeQualquer, temModulo } = usePermissoes();

  const liberado =
    (!modulo || temModulo(modulo)) &&
    (!moduloQualquer || moduloQualquer.some(temModulo)) &&
    (qualquer ? podeQualquer(...qualquer) : permissao ? pode(permissao) : true);

  return <>{liberado ? children : fallback}</>;
}

/** Protege uma tela: sem permissão, volta pro início com um aviso. */
export function RotaComPermissao({ permissao, qualquer, modulo, moduloQualquer, children }: Omit<Props, "fallback">) {
  const { pode, podeQualquer, temModulo, role } = usePermissoes();

  // o dono do sistema (administrador) só usa o dashboard e a lista de empresas: as telas de uma empresa
  // (máquinas, O.S., usuários...) não abrem para ele — volta ao início sem aviso
  const ehAdmin = role === "ADMIN";
  const liberado =
    !ehAdmin &&
    (!modulo || temModulo(modulo)) &&
    (!moduloQualquer || moduloQualquer.some(temModulo)) &&
    (qualquer ? podeQualquer(...qualquer) : permissao ? pode(permissao) : true);

  useEffect(() => {
    if (!liberado && !ehAdmin) notify.error("Você não tem acesso a essa tela.");
  }, [liberado, ehAdmin]);

  return liberado ? <>{children}</> : <Navigate to="/" replace />;
}

/** Tela só do dono do sistema (administrador). O servidor confere de novo em toda chamada. */
export function RotaSoAdmin({ children }: { children: ReactNode }) {
  const { role } = usePermissoes();
  const liberado = role === "ADMIN";

  useEffect(() => {
    if (!liberado) notify.error("Você não tem acesso a essa tela.");
  }, [liberado]);

  return liberado ? <>{children}</> : <Navigate to="/" replace />;
}
