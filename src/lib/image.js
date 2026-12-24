function loadImageFromUrl(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('We could not open that image. Try a JPEG, PNG or WebP photo.'));
    image.src = url;
  });
}

export async function resizeImageFile(file, { maxSize = 1600, quality = 0.82, maxBytes = 12 * 1024 * 1024 } = {}) {
  if (!file) throw new Error('Choose an image first.');
  if (!/^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.type || '')) {
    throw new Error('Choose a JPEG, PNG, WebP or GIF image.');
  }
  if (file.size > maxBytes) throw new Error('That image is large. Choose one under 12 MB.');

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImageFromUrl(objectUrl);
    const scale = Math.min(1, maxSize / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height));
    const width = Math.max(1, Math.round((image.naturalWidth || image.width) * scale));
    const height = Math.max(1, Math.round((image.naturalHeight || image.height) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function fetchImageAsDataUrl(url, { maxSize = 2000, quality = 0.9 } = {}) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load the example image.');
  const blob = await response.blob();
  const file = new File([blob], 'example.jpg', { type: blob.type || 'image/jpeg' });
  return resizeImageFile(file, { maxSize, quality });
}

export function dataUrlFileName(file) {
  return file?.name ? file.name.replace(/\.[^.]+$/, '') : 'recipe photo';
}
