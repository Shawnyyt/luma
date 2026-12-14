import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import DOMPurify from 'dompurify';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function sanitizeHighlightHtml(raw?: string | null, fallback = ''): string {
  const source = raw || fallback;
  return DOMPurify.sanitize(source, {
    ALLOWED_TAGS: ['em', 'strong', 'span', 'mark', 'b'],
    ALLOWED_ATTR: ['class', 'style'],
  });
}

export function formatCount(val?: string | number | null): string {
  if (val === null || val === undefined || val === '') return '0';
  if (typeof val === 'string' && /[万wWkK+]/.test(val)) return val;
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  if (num >= 10000) {
    return `${(num / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  }
  return String(num);
}

export function parseNumericCount(val?: string | number | null): number {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return val;
  if (val.includes('万')) {
    return Math.round(parseFloat(val.replace('万', '')) * 10000) || 0;
  }
  return parseInt(val, 10) || 0;
}

/**
 * 将后端绝对时间（yyyy-MM-dd HH:mm:ss 或 ISO）实时格式化为动态相对时间；
 * 兼容旧缓存中已预格式化的相对时间字符串（并修正 "0分钟前" -> "刚刚"）
 */
export function formatRelativeTime(raw?: string | null, nowMs: number = Date.now()): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed === '0分钟前') return '刚刚';

  // 仅当包含完整日期时间（YYYY-MM-DD）时按时间戳实时换算
  if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed;
  }

  const normalized = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  const target = new Date(normalized);
  if (Number.isNaN(target.getTime())) {
    return trimmed;
  }

  const diffMs = Math.max(0, nowMs - target.getTime());
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHour = Math.floor(diffMs / 3_600_000);
  const diffDay = Math.floor(diffMs / 86_400_000);

  if (diffMin < 1) return '刚刚';
  if (diffHour < 1) return `${diffMin}分钟前`;
  if (diffDay < 1) return `${diffHour}小时前`;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (diffDay === 1) {
    return `昨天 ${pad(target.getHours())}:${pad(target.getMinutes())}`;
  }
  if (diffDay < 7) return `${diffDay}天前`;

  const nowDate = new Date(nowMs);
  if (target.getFullYear() === nowDate.getFullYear()) {
    return `${pad(target.getMonth() + 1)}-${pad(target.getDate())}`;
  }
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`;
}

export const PRESET_TOPICS = [
  { id: '1', name: '城市漫步' },
  { id: '2', name: '咖啡探店' },
  { id: '3', name: '居家好物' },
  { id: '4', name: '摄影构图' },
  { id: '5', name: '极简穿搭' },
  { id: '6', name: '周末露营' },
  { id: '7', name: '效率工具' },
  { id: '8', name: '手作烘焙' },
];
