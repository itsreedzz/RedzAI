import type { ImagePayload } from '@/types/chat';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_WIDTH = 800;
const MAX_BASE64_LENGTH = 1_400_000;

export interface ProcessedImage extends ImagePayload {
  dataUrl: string;
}

export function compressImageFile(file: File): Promise<ProcessedImage> {
  if (!ALLOWED_TYPES.has(file.type)) {
    return Promise.reject(new Error('Format gambar harus JPG, PNG, atau WebP.'));
  }
  if (file.size > MAX_FILE_BYTES) {
    return Promise.reject(new Error('Ukuran file gambar maksimal 5 MB.'));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar tidak valid atau rusak.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        if (width > MAX_WIDTH) {
          height = Math.round(height * (MAX_WIDTH / width));
          width = MAX_WIDTH;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser gagal memproses kanvas gambar.'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        let base64 = dataUrl.split(',')[1] ?? '';

        if (base64.length > MAX_BASE64_LENGTH) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.5);
          base64 = dataUrl.split(',')[1] ?? '';
        }

        if (!base64 || base64.length > MAX_BASE64_LENGTH) {
          reject(new Error('Ukuran gambar masih terlalu besar setelah dikompres.'));
          return;
        }

        resolve({ mimeType: 'image/jpeg', data: base64, dataUrl });
      };
      img.src = String(event.target?.result ?? '');
    };
    reader.readAsDataURL(file);
  });
}