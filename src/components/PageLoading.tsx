import { Loader2 } from "lucide-react";

/**
 * Fallback do React.lazy() nas rotas — aparece só por uma fração de
 * segundo (o chunk da página já vem do cache do navegador depois da
 * primeira visita), mas evita a tela "piscar" em branco nessa espera.
 */
export function PageLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-slate-400">
      <Loader2 size={22} className="animate-spin" />
    </div>
  );
}
