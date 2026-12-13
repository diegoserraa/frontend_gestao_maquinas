import { describe, expect, it } from "vitest";
import { ordenarEventosOS, type StatusOS } from "./ordemDeServicoTimeline";

type Evento = { chave: string; status: StatusOS; data: string };

describe("ordenarEventosOS", () => {
  it("ordem normal (tudo em sequência correta) permanece igual", () => {
    const eventos: Evento[] = [
      { chave: "abertura", status: "aberta", data: "2026-01-01T10:00:00Z" },
      { chave: "atribuicao", status: "atribuida", data: "2026-01-01T10:05:00Z" },
      { chave: "andamento", status: "andamento", data: "2026-01-01T10:10:00Z" },
      { chave: "finalizacao", status: "finalizada", data: "2026-01-01T12:00:00Z" },
    ];
    expect(ordenarEventosOS(eventos).map((e) => e.chave)).toEqual(["abertura", "atribuicao", "andamento", "finalizacao"]);
  });

  it("caso real (OS #3219-3226): data_atribuicao gravada DEPOIS de data_inicio_atendimento — o estágio do ciclo de vida vence, não a data crua", () => {
    const eventos: Evento[] = [
      { chave: "abertura", status: "aberta", data: "2026-09-28T01:00:00Z" },
      // bug antigo de fuso horário: atribuicao ficou com timestamp POSTERIOR ao de andamento
      { chave: "andamento", status: "andamento", data: "2026-09-28T01:38:05.025Z" },
      { chave: "atribuicao", status: "atribuida", data: "2026-09-28T05:24:28.000Z" },
      { chave: "finalizacao", status: "finalizada", data: "2026-09-28T10:00:00Z" },
    ];
    expect(ordenarEventosOS(eventos).map((e) => e.chave)).toEqual(["abertura", "atribuicao", "andamento", "finalizacao"]);
  });

  it("pausas/retomadas múltiplas continuam ordenadas entre si pela própria data (mesmo estágio)", () => {
    const eventos: Evento[] = [
      { chave: "andamento", status: "andamento", data: "2026-01-01T10:00:00Z" },
      { chave: "retomada-1", status: "retomada", data: "2026-01-01T11:00:00Z" },
      { chave: "pausa-2", status: "pausada", data: "2026-01-01T12:00:00Z" },
      { chave: "pausa-1", status: "pausada", data: "2026-01-01T10:30:00Z" },
      { chave: "retomada-2", status: "retomada", data: "2026-01-01T13:00:00Z" },
      { chave: "finalizacao", status: "finalizada", data: "2026-01-01T14:00:00Z" },
    ];
    expect(ordenarEventosOS(eventos).map((e) => e.chave)).toEqual([
      "andamento",
      "pausa-1",
      "retomada-1",
      "pausa-2",
      "retomada-2",
      "finalizacao",
    ]);
  });

  it("cancelamento sempre fica no fim, mesmo com data mais antiga que eventos anteriores", () => {
    const eventos: Evento[] = [
      { chave: "abertura", status: "aberta", data: "2026-01-01T10:00:00Z" },
      { chave: "atribuicao", status: "atribuida", data: "2026-01-01T10:05:00Z" },
      // data do cancelamento corrompida/anterior às demais — ainda assim é o desfecho, fica por último
      { chave: "cancelamento", status: "cancelada", data: "2026-01-01T09:00:00Z" },
    ];
    expect(ordenarEventosOS(eventos).map((e) => e.chave)).toEqual(["abertura", "atribuicao", "cancelamento"]);
  });
});
