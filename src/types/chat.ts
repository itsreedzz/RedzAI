export type Role = 'user' | 'model';

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ImagePayload {
  mimeType: AllowedImageMime;
  data: string;
}

export interface StoredMessage {
  role: Role;
  text: string;
}

export interface ChatMessage extends StoredMessage {
  id: string;
  /** Hanya disimpan di memori UI saat sesi berlangsung (tidak masuk Firestore) */
  previewImage?: string;
  /** Dipakai agar fitur Regenerate setelah upload gambar tetap membawa gambar */
  rawImage?: ImagePayload;
}

export interface Conversation {
  id: string;
  title: string;
  messages: StoredMessage[];
  updatedAt: number;
}