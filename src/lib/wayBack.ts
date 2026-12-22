/** What the way back is called, from the page the visitor came from. */
export const backLabel = (from?: string) =>
  !from || from.startsWith("/estoque")
    ? "Voltar ao estoque"
    : from.startsWith("/comparar")
      ? "Voltar à comparação"
      : from === "/"
        ? "Voltar ao início"
        : from.startsWith("/favoritos")
          ? "Voltar aos favoritos"
          : "Voltar ao carro anterior";
