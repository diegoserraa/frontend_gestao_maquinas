/** Mapa chave completa ("os.exigir_qr_iniciar") -> valor salvo (sempre string:
 * "true"/"false" pra boolean, a própria string pro enum) — o backend sempre
 * devolve TODAS as chaves do catálogo, nunca falta uma. */
export type ConfiguracoesEmpresa = Record<string, string>;
