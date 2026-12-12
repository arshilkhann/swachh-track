const supportedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const uploadLimit = 5 * 1024 * 1024;

export async function prepareEvidencePhoto(file: File): Promise<File> {
  if (file.size > 0 && file.size <= uploadLimit && supportedTypes.has(file.type)) return file;

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image conversion is unavailable');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!photo || photo.type !== 'image/jpeg' || photo.size > uploadLimit) {
      throw new Error('Could not convert image to an uploadable JPEG');
    }
    return new File([photo], `${file.name.replace(/\.[^.]+$/, '') || 'evidence'}.jpg`, { type: photo.type });
  } catch {
    throw new Error('Choose a JPEG, PNG or WebP image under 5 MB. If your phone saved it as HEIC, export it as JPEG or use a screenshot.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
