import type { Conversation } from '@/types/chat';

export interface ConversationGroup {
  label: string;
  items: Conversation[];
}

export function groupConversationsByDate(conversations: Conversation[]): ConversationGroup[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfLast7Days = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const buckets: Record<string, Conversation[]> = {
    'Hari Ini': [],
    Kemarin: [],
    '7 Hari Terakhir': [],
    'Lebih Lama': [],
  };

  for (const conv of conversations) {
    const ts = conv.updatedAt || 0;
    if (ts >= startOfToday) buckets['Hari Ini'].push(conv);
    else if (ts >= startOfYesterday) buckets['Kemarin'].push(conv);
    else if (ts >= startOfLast7Days) buckets['7 Hari Terakhir'].push(conv);
    else buckets['Lebih Lama'].push(conv);
  }

  return Object.entries(buckets)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}

export function makeSmartTitle(text: string): string {
  const cleaned = text.replace(/[`*_#>\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Chat Baru';
  if (cleaned.length <= 38) return cleaned;
  const cut = cleaned.slice(0, 38);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 18 ? cut.slice(0, lastSpace) : cut).trim()}...`;
}

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}