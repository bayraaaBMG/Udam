export async function fileToJpeg(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("Зураг файл сонгоно уу.");
  const bitmap = await createImageBitmap(file);
  const max = 1400;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Зургийг бэлдэж чадсангүй.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const data = canvas.toDataURL("image/jpeg", 0.72);
  if (data.length > 1_700_000) throw new Error("Зураг хэт том байна. Өөр зураг сонгоно уу.");
  return data;
}
