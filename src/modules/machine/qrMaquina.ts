/** Extrai o id da máquina de um valor escaneado — aceita tanto a URL
 * completa do QR (`${FRONTEND_URL}/machines/123`) quanto um id "cru" (QR
 * mais antigo, ou leitura manual). Mesma tolerância já usada nos handlers de
 * onScan das dashboards (DasboardOperador.tsx e afins). */
export function extrairIdDaMaquina(valorEscaneado: string): number | null {
  const bruto = valorEscaneado.trim();
  const match = bruto.match(/\/machines\/(\d+)\/?$/);
  const idStr = match ? match[1] : bruto;
  const id = Number(idStr);
  return Number.isInteger(id) && id > 0 ? id : null;
}
