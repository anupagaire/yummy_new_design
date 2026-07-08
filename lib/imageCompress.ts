// Compresses an image file if it's larger than targetSizeKB.
// Returns a new File (JPEG) if compression happened, otherwise the original file.
async function compressImage(
  file: File,
  targetSizeKB = 300,
  maxWidth = 1600,
): Promise<File> {
  // If already small enough, don't touch it
  if (file.size / 1024 <= targetSizeKB) {
    return file;
  }

  const imageBitmap = await createImageBitmap(file);

  // Scale down dimensions if needed
  let { width, height } = imageBitmap;
  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(imageBitmap, 0, 0, width, height);

  // Try decreasing quality until under targetSizeKB (or quality floor reached)
  let quality = 0.9;
  let blob: Blob | null = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality),
  );

  while (blob && blob.size / 1024 > targetSizeKB && quality > 0.1) {
    quality -= 0.1;
    // eslint-disable-next-line no-await-in-loop
    blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
  }

  if (!blob) return file;

  return new File([blob], file.name.replace(/\.[^/.]+$/, '.jpg'), {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}