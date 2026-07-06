// İstemci tarafı: telefon fotoğrafını canvas ile küçültür (en fazla 1600px kenar,
// JPEG 0.8). Hem AI okuması hem arşiv için makul boyut; metin okunur kalır.
// Yalnız tarayıcıda çalışır (client component'lerde import edilmeli).
export function downscaleImage(file: File): Promise<{ base64: string; mediaType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const MAX = 1600;
        const scale = Math.min(1, MAX / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Görsel işlenemedi')); return; }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        resolve({ base64: dataUrl.slice(dataUrl.indexOf(',') + 1), mediaType: 'image/jpeg' });
      };
      img.onerror = () => reject(new Error('Görsel yüklenemedi'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Dosya okunamadı'));
    reader.readAsDataURL(file);
  });
}
