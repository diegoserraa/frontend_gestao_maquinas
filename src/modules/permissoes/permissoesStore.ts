/**
 * Guarda as permissões do usuário logado.
 *
 * Fica no localStorage (a tela já abre com o menu certo depois de um F5) e é
 * exposto como "store externa" pro React (useSyncExternalStore) — sem provider,
 * sem biblioteca. O backend é sempre quem decide; aqui só se esconde o que não
 * adianta mostrar.
 */

const CHAVE = "permissoes";

export type EstadoPermissoes = {
  lista: string[];
  conjunto: ReadonlySet<string>;
};

const VAZIO: EstadoPermissoes = { lista: [], conjunto: new Set() };

let brutoEmCache: string | null | undefined;
let estadoEmCache: EstadoPermissoes = VAZIO;

const ouvintes = new Set<() => void>();

const avisar = () => ouvintes.forEach((cb) => cb());

/** Devolve sempre o MESMO objeto enquanto o conteúdo não mudar (exigência do useSyncExternalStore). */
export function lerPermissoes(): EstadoPermissoes {
  let bruto: string | null = null;

  try {
    bruto = localStorage.getItem(CHAVE);
  } catch {
    return VAZIO;
  }

  if (bruto === brutoEmCache) return estadoEmCache;

  brutoEmCache = bruto;

  try {
    const lista: string[] = bruto ? JSON.parse(bruto) : [];
    estadoEmCache = Array.isArray(lista) ? { lista, conjunto: new Set(lista) } : VAZIO;
  } catch {
    estadoEmCache = VAZIO;
  }

  return estadoEmCache;
}

export function salvarPermissoes(lista: string[]): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista));
  } catch {
    // navegador sem armazenamento: segue sem cache
  }

  avisar();
}

export function limparPermissoes(): void {
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    // ignora
  }

  avisar();
}

export function assinarPermissoes(cb: () => void): () => void {
  ouvintes.add(cb);
  window.addEventListener("storage", cb); // outra aba mudou (login/logout)

  return () => {
    ouvintes.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export const permissoesDoServidor = (): EstadoPermissoes => VAZIO;

/**
 * Módulos opcionais (os/monitoramento/inspecao/epi) que a empresa tem ativos —
 * mesmo padrão de permissoesStore acima, guardado à parte pra não mexer no
 * formato já testado de lerPermissoes/salvarPermissoes.
 */
const CHAVE_MODULOS = "modulos";

export type EstadoModulos = { conjunto: ReadonlySet<string> };

const MODULOS_VAZIO: EstadoModulos = { conjunto: new Set() };

let modulosBrutoEmCache: string | null | undefined;
let modulosEstadoEmCache: EstadoModulos = MODULOS_VAZIO;

const ouvintesModulos = new Set<() => void>();
const avisarModulos = () => ouvintesModulos.forEach((cb) => cb());

export function lerModulos(): EstadoModulos {
  let bruto: string | null = null;

  try {
    bruto = localStorage.getItem(CHAVE_MODULOS);
  } catch {
    return MODULOS_VAZIO;
  }

  if (bruto === modulosBrutoEmCache) return modulosEstadoEmCache;

  modulosBrutoEmCache = bruto;

  try {
    const lista: string[] = bruto ? JSON.parse(bruto) : [];
    modulosEstadoEmCache = Array.isArray(lista) ? { conjunto: new Set(lista) } : MODULOS_VAZIO;
  } catch {
    modulosEstadoEmCache = MODULOS_VAZIO;
  }

  return modulosEstadoEmCache;
}

export function salvarModulos(lista: string[]): void {
  try {
    localStorage.setItem(CHAVE_MODULOS, JSON.stringify(lista));
  } catch {
    // navegador sem armazenamento: segue sem cache
  }

  avisarModulos();
}

export function limparModulos(): void {
  try {
    localStorage.removeItem(CHAVE_MODULOS);
  } catch {
    // ignora
  }

  avisarModulos();
}

export function assinarModulos(cb: () => void): () => void {
  ouvintesModulos.add(cb);
  window.addEventListener("storage", cb);

  return () => {
    ouvintesModulos.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export const modulosDoServidor = (): EstadoModulos => MODULOS_VAZIO;
