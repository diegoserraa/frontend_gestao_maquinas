// ── Comprime e normaliza fotos tiradas na hora ────────────
// Fotos de câmera saem gigantes (3-8MB, 4000x3000+) e guardam a
// orientação real num metadado EXIF em vez de nos pixels — cada
// navegador aplica essa rotação de um jeito, o que causa o efeito
// de "piscar/girar" que só aparece com fotos recém tiradas.
// createImageBitmap com imageOrientation:"from-image" já desenha os
// pixels na orientação correta, e o canvas reduz o tamanho — o
// arquivo final decodifica quase instantaneamente e nunca precisa
// re-rotacionar depois de renderizado.
export async function normalizeAndCompressImage(
  file: File,
  maxDimension = 1920,
  quality = 0.82
): Promise<File> {
  const isImage =
    file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif)$/i.test(file.name);

  // não mexe em PDF/DOC/etc — só imagens precisam desse tratamento
  if (!isImage) return file;

  // GIF perde a animação se for pro canvas — mantém como está
  if (file.type === "image/gif" || /\.gif$/i.test(file.name)) return file;

  try {
    if (typeof createImageBitmap !== "function") return file;

    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });

    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality)
    );

    if (!blob) return file;

    // se por acaso a compressão saiu maior que o original (raro,
    // acontece com imagens já muito pequenas), fica com o original
    if (blob.size >= file.size) return file;

    const newName = file.name.replace(/\.[^./\\]+$/, "") + ".jpg";
    return new File([blob], newName, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch (err) {
    // se der qualquer erro na compressão, segue com o arquivo original
    // em vez de travar o envio
    console.error("[imageCompression] erro ao normalizar imagem:", err);
    return file;
  }
}
