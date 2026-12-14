import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Heart, Play, Pin } from 'lucide-react';
import { toast } from 'sonner';
import { noteApi } from '@/api/note';
import { ApiError } from '@/lib/http';
import { UserAvatar } from '@/components/ui/Avatar';
import { useAuthStore } from '@/store/useAuthStore';
import { useInteractionStore } from '@/store/useInteractionStore';
import { useUiStore } from '@/store/useUiStore';
import { cn, formatCount, parseNumericCount, sanitizeHighlightHtml } from '@/lib/utils';
import type { NoteIsLikedAndCollected } from '@/types/api';

export interface NoteCardData {
  noteId: string;
  cover: string;
  title: string;
  highlightTitle?: string;
  avatar: string;
  nickname: string;
  likeTotal: string | number;
  type?: number;
  source?: string;
  isTop?: boolean;
  isLiked?: boolean;
}

const sourceBadgeMap: Record<string, { label: string; className: string }> = {
  following: { label: '关注', className: 'bg-sky-500/85 text-white' },
  topic: { label: '兴趣', className: 'bg-emerald-500/85 text-white' },
  trending: { label: '热门', className: 'bg-[#ff2442]/85 text-white' },
  cf: { label: '猜你喜欢', className: 'bg-violet-500/85 text-white' },
};

interface NoteCardProps {
  note: NoteCardData;
  onClick: (noteId: string) => void;
  className?: string;
}

export function NoteCard({ note, onClick, className }: NoteCardProps) {
  const token = useAuthStore((s) => s.token);
  const openLoginModal = useUiStore((s) => s.openLoginModal);
  const cached = useInteractionStore((s) => s.noteLikeState[note.noteId]);
  const setNoteLikeState = useInteractionStore((s) => s.setNoteLikeState);
  const queryClient = useQueryClient();
  const likingRef = useRef(false);

  const isLiked = cached ? cached.liked : Boolean(note.isLiked);
  const displayLikeCount = cached ? cached.count : parseNumericCount(note.likeTotal);

  const syncInteractionCache = (nextLiked: boolean) => {
    queryClient.setQueryData<NoteIsLikedAndCollected>(
      ['note-interaction', note.noteId],
      (old) => ({
        noteId: note.noteId,
        isLiked: nextLiked,
        isCollected: old?.isCollected ?? false,
      })
    );
  };

  const handleToggleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) {
      openLoginModal();
      return;
    }
    if (likingRef.current) return;

    const prevLiked = isLiked;
    const prevCount = displayLikeCount;
    const nextLiked = !prevLiked;
    const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));

    likingRef.current = true;
    setNoteLikeState(note.noteId, nextLiked, nextCount);
    syncInteractionCache(nextLiked);
    try {
      if (nextLiked) {
        await noteApi.like(note.noteId);
      } else {
        await noteApi.unlike(note.noteId);
      }
    } catch (err) {
      if (err instanceof ApiError && err.errorCode === 'NOTE-20008') {
        setNoteLikeState(note.noteId, true, Math.max(1, prevCount));
        syncInteractionCache(true);
      } else if (err instanceof ApiError && err.errorCode === 'NOTE-20009') {
        setNoteLikeState(note.noteId, false, prevCount);
        syncInteractionCache(false);
      } else {
        setNoteLikeState(note.noteId, prevLiked, prevCount);
        syncInteractionCache(prevLiked);
        toast.error((err as Error).message || '点赞操作失败');
      }
    } finally {
      likingRef.current = false;
    }
  };

  const badge = note.source ? sourceBadgeMap[note.source] : null;
  const fallbackCover = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffe4e8"/><stop offset="100%" stop-color="#f5f5f5"/></linearGradient></defs><rect width="600" height="750" fill="url(#g)"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#a3a3a3" font-size="28" font-family="sans-serif">Luma笔记</text></svg>`
  )}`;

  return (
    <article
      onClick={() => onClick(note.noteId)}
      className={cn(
        'group mb-4 break-inside-avoid cursor-pointer overflow-hidden rounded-2xl bg-white transition-transform duration-200 hover:-translate-y-0.5',
        className
      )}
    >
      <div className="relative overflow-hidden rounded-2xl bg-neutral-100 ring-1 ring-black/5">
        <img
          src={note.cover || fallbackCover}
          alt={note.title}
          loading="lazy"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.src !== fallbackCover) img.src = fallbackCover;
          }}
          className="w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          style={{ minHeight: 180, maxHeight: 380 }}
        />

        {note.type === 1 && (
          <div className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs">
            <Play className="h-3.5 w-3.5 fill-current" />
          </div>
        )}

        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
          {note.isTop && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-neutral-900/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
              <Pin className="h-3 w-3" /> 置顶
            </span>
          )}
          {badge && (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[11px] font-medium backdrop-blur-xs',
                badge.className
              )}
            >
              {badge.label}
            </span>
          )}
        </div>
      </div>

      <div className="px-1.5 pt-2.5 pb-1">
        {note.highlightTitle ? (
          <h3
            className="es-highlight line-clamp-2 text-[14px] leading-snug font-medium text-neutral-900 transition-colors group-hover:text-[#ff2442]"
            dangerouslySetInnerHTML={{
              __html: sanitizeHighlightHtml(note.highlightTitle, note.title),
            }}
          />
        ) : (
          <h3 className="line-clamp-2 text-[14px] leading-snug font-medium text-neutral-900 transition-colors group-hover:text-[#ff2442]">
            {note.title}
          </h3>
        )}

        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-neutral-500">
          <div className="flex min-w-0 items-center gap-1.5">
            <UserAvatar src={note.avatar} name={note.nickname} size="xs" />
            <span className="truncate">{note.nickname}</span>
          </div>
          <button
            type="button"
            onClick={handleToggleLike}
            aria-label={isLiked ? '取消点赞' : '点赞'}
            className={cn(
              'flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 transition-colors hover:bg-neutral-100',
              isLiked ? 'text-[#ff2442]' : 'text-neutral-500 hover:text-[#ff2442]'
            )}
          >
            <Heart className={cn('h-3.5 w-3.5', isLiked && 'fill-[#ff2442] text-[#ff2442]')} />
            <span>{cached ? formatCount(displayLikeCount) : formatCount(note.likeTotal)}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
