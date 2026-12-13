import { MYMAQ } from "./mymaqPaths";
import wordmarkClaro from "@/assets/brand/mymaq-wordmark.png";
import wordmarkEscuro from "@/assets/brand/mymaq-wordmark-escuro.png";

/**
 * Marca oficial MyMaq360.
 *
 * O nome escrito (LogoNome) usa a arte oficial em PNG, não um SVG
 * reconstruído: o "0" de 360 tem um anel + ponto azul minúsculos demais
 * pra sobreviver ao anti-aliasing em qualquer tamanho de texto comum do
 * app (vira uma bolha verde sólida) — a imagem já vem anti-aliased
 * corretamente pelo material oficial da marca.
 *
 * O ícone isolado (LogoIcone, mesma geometria de public/favicon.svg e
 * public/pwa-*.png) continua vetor — aqui não há esse problema de escala,
 * e fica reservado para o ícone do app, nunca combinado com o nome.
 */

type Props = {
  /** tamanho do símbolo em pixels (largura = altura) */
  size?: number;
  className?: string;
};

/** Só o símbolo (ícone com cantos arredondados, anel verde + ponto azul). */
export function LogoIcone({ size = 32, className }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <rect width="100" height="100" rx="24" fill="#16244A" />
      <path d={MYMAQ.ring} fill="#10A37F" />
      <circle cx="50" cy="24" r="6.5" fill="#2563EB" />
    </svg>
  );
}

/** Só o nome escrito ("MyMaq360"), sem o ícone. */
export function LogoNome({
  className,
  escuro = false,
}: {
  className?: string;
  escuro?: boolean;
}) {
  return (
    <img
      src={escuro ? wordmarkEscuro : wordmarkClaro}
      alt="MyMaq360"
      className={className}
      style={{ height: "1em", width: "auto", display: "inline-block", verticalAlign: "middle" }}
    />
  );
}

/** Marca no dia a dia do produto (cabeçalho, login, impressão etc.) — só o
 * nome escrito, igual à logo oficial. O ícone isolado (LogoIcone) fica
 * reservado para o ícone do app (favicon/PWA), nunca combinado com o nome. */
export function Logo({
  className,
  textoClassName,
  escuro = false,
}: { className?: string; textoClassName?: string; escuro?: boolean }) {
  return (
    <span className={className}>
      <LogoNome className={textoClassName} escuro={escuro} />
    </span>
  );
}
