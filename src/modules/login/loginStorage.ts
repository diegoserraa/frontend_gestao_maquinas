import type { User } from "./loginType";
import { limparModulos, limparPermissoes, salvarModulos, salvarPermissoes } from "@/modules/permissoes/permissoesStore";


/** Recado que a tela de login mostra uma vez (ex.: sessão encerrada por troca de senha). */
export const AVISO_DE_LOGIN = "aviso_de_login";

export function saveAuth(
  token:string,
  user:User,
  permissoes:string[] = [],
  modulos:string[] = []
){

  salvarPermissoes(permissoes);
  salvarModulos(modulos);


  localStorage.setItem(
    "token",
    token
  );


  localStorage.setItem(
    "user",
    JSON.stringify(user)
  );

}



export function getToken(){

  return localStorage.getItem(
    "token"
  );

}



export function getUser():User|null{

  const user =
    localStorage.getItem("user");


  return user
    ? JSON.parse(user)
    : null;

}


export function logout(){

  limparPermissoes();
  limparModulos();

  localStorage.removeItem(
    "token"
  );

  localStorage.removeItem(
    "user"
  );

}