export async function friendCode(uid) {
  const input = new TextEncoder().encode('kronika:friend:v1:' + uid);
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', input));
  const digits = Array.from(bytes.slice(0, 12), byte => byte.toString(16).padStart(2, '0')).join('');
  return 'KD-' + digits.toUpperCase().match(/.{6}/g).join('-');
}

export async function thumbnail(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error('Wybierz obraz PNG, JPG lub WebP o rozmiarze do 8 MB.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const side = Math.min(bitmap.width, bitmap.height);
    for (const size of [96, 80, 64, 48, 32]) {
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#24231e';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(bitmap, (bitmap.width-side)/2, (bitmap.height-side)/2, side, side, 0, 0, size, size);
      for (const quality of [0.8, 0.55, 0.3]) {
        const image = canvas.toDataURL('image/webp', quality);
        if (image.length <= 1950) return image;
      }
    }
    throw new Error('Wybierz prostszy obraz miniatury.');
  } finally { bitmap.close(); }
}
