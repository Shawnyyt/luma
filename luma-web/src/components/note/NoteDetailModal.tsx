import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Hash,
  Heart,
  MoreHorizontal,
  Pin,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { UserAvatar } from '@/components/ui/Avatar';
import { CommentSection } from '@/components/comment/CommentSection';
import { noteApi } from '@/api/note';
import { relationApi } from '@/api/relation';
import { ApiError } from '@/lib/http';
import { useAuthStore } from '@/store/useAuthStore';
import { useInteractionStore } from '@/store/useInteractionStore';
import { useUiStore } from '@/store/useUiStore';
import { cn, formatCount } from '@/lib/utils';
import type { NoteIsLikedAndCollected } from '@/types/api';

export function NoteDetailModal() {
  const noteId = useUiStore((s) => s.activeNoteId);
  const activeNotePreview = useUiStore((s) => s.activeNotePreview);
  const closeNoteModal = useUiStore((s) => s.closeNoteModal);
  const openLoginModal = useUiStore((s) => s.openLoginModal);
  const token = useAuthStore((s) => s.token);
  const currentUser = useAuthStore((s) => s.currentUser);
  const cachedNoteLike = useInteractionStore((s) => (noteId ? s.noteLikeState[noteId] : undefined));
  const setNoteLikeState = useInteractionStore((s) => s.setNoteLikeState);
  const followingUserIds = useInteractionStore((s) => s.followingUserIds);
  const setFollowingUser = useInteractionStore((s) => s.setFollowingUser);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [imgIdx, setImgIdx] = useState(0);
  const [liked, setLiked] = useState(false);
  const [collected, setCollected] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [collectCount, setCollectCount] = useState(0);

  const { data: note, isLoading, isError, error } = useQuery({
    queryKey: ['note-detail', noteId],
    queryFn: () => noteApi.detail(noteId!),
    enabled: Boolean(noteId),
  });

  const following = Boolean(note?.creatorId && followingUserIds[String(note.creatorId)]);

  const { data: interactionStatus } = useQuery({
    queryKey: ['note-interaction', noteId],
    queryFn: () => noteApi.isLikedAndCollected(noteId!),
    enabled: Boolean(noteId && token),
  });

  // 仅在切换打开新笔记时初始化轮播索引与初始计数（避免 interactionStatus 刷新覆盖乐观计数）
  useEffect(() => {
    setImgIdx(0);
    if (!noteId) return;
    setLikeCount(cachedNoteLike?.count ?? activeNotePreview?.likeTotal ?? 0);
    setCollectCount(activeNotePreview?.collectTotal ?? 0);
    setLiked(cachedNoteLike?.liked ?? false);
    setCollected(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId]);

  useEffect(() => {
    if (!note) return;
    if (note.likeTotal !== undefined && cachedNoteLike === undefined) {
      setLikeCount(note.likeTotal);
    }
    if (note.collectTotal !== undefined) {
      setCollectCount(note.collectTotal);
    }
  }, [note, cachedNoteLike]);

  // 乐观更新：点赞（直接同步更新 Query 缓存，避免重拉旧缓存引发状态回弹闪烁）
  const likeMutation = useMutation({
    mutationFn: (nextLiked: boolean) =>
      nextLiked ? noteApi.like(noteId!) : noteApi.unlike(noteId!),
    onMutate: (nextLiked) => {
      const prevLiked = liked;
      const prevCount = likeCount;
      const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));
      setLiked(nextLiked);
      setLikeCount(nextCount);
      if (noteId) {
        setNoteLikeState(noteId, nextLiked, nextCount);
        queryClient.setQueryData<NoteIsLikedAndCollected>(
          ['note-interaction', noteId],
          (old) => ({
            noteId,
            isLiked: nextLiked,
            isCollected: old?.isCollected ?? collected,
          })
        );
      }
      return { prevLiked, prevCount };
    },
    onError: (err, _vars, ctx) => {
      // 若后端提示“已点赞/未点赞”，以服务端真实状态为准进行自愈同步
      if (err instanceof ApiError && err.errorCode === 'NOTE-20008') {
        const syncedCount = Math.max(1, ctx?.prevCount ?? likeCount);
        setLiked(true);
        setLikeCount(syncedCount);
        if (noteId) {
          setNoteLikeState(noteId, true, syncedCount);
          queryClient.setQueryData<NoteIsLikedAndCollected>(
            ['note-interaction', noteId],
            (old) => ({ noteId, isLiked: true, isCollected: old?.isCollected ?? collected })
          );
        }
        return;
      }
      if (err instanceof ApiError && err.errorCode === 'NOTE-20009') {
        const syncedCount = ctx?.prevCount ?? likeCount;
        setLiked(false);
        setLikeCount(syncedCount);
        if (noteId) {
          setNoteLikeState(noteId, false, syncedCount);
          queryClient.setQueryData<NoteIsLikedAndCollected>(
            ['note-interaction', noteId],
            (old) => ({ noteId, isLiked: false, isCollected: old?.isCollected ?? collected })
          );
        }
        return;
      }
      if (ctx) {
        setLiked(ctx.prevLiked);
        setLikeCount(ctx.prevCount);
        if (noteId) {
          setNoteLikeState(noteId, ctx.prevLiked, ctx.prevCount);
          queryClient.setQueryData<NoteIsLikedAndCollected>(
            ['note-interaction', noteId],
            (old) => ({ noteId, isLiked: ctx.prevLiked, isCollected: old?.isCollected ?? collected })
          );
        }
      }
      toast.error((err as Error).message || '点赞操作失败');
    },
  });

  // 乐观更新：收藏（直接同步更新 Query 缓存，无闪烁）
  const collectMutation = useMutation({
    mutationFn: (nextCollected: boolean) =>
      nextCollected ? noteApi.collect(noteId!) : noteApi.uncollect(noteId!),
    onMutate: (nextCollected) => {
      const prevCollected = collected;
      const prevCount = collectCount;
      setCollected(nextCollected);
      setCollectCount((c) => Math.max(0, c + (nextCollected ? 1 : -1)));
      if (noteId) {
        queryClient.setQueryData<NoteIsLikedAndCollected>(
          ['note-interaction', noteId],
          (old) => ({
            noteId,
            isLiked: old?.isLiked ?? liked,
            isCollected: nextCollected,
          })
        );
      }
      return { prevCollected, prevCount };
    },
    onError: (err, _vars, ctx) => {
      if (err instanceof ApiError && err.errorCode === 'NOTE-20010') {
        setCollected(true);
        if (noteId) {
          queryClient.setQueryData<NoteIsLikedAndCollected>(
            ['note-interaction', noteId],
            (old) => ({ noteId, isLiked: old?.isLiked ?? liked, isCollected: true })
          );
        }
        return;
      }
      if (err instanceof ApiError && err.errorCode === 'NOTE-20011') {
        setCollected(false);
        if (noteId) {
          queryClient.setQueryData<NoteIsLikedAndCollected>(
            ['note-interaction', noteId],
            (old) => ({ noteId, isLiked: old?.isLiked ?? liked, isCollected: false })
          );
        }
        return;
      }
      if (ctx) {
        setCollected(ctx.prevCollected);
        setCollectCount(ctx.prevCount);
        if (noteId) {
          queryClient.setQueryData<NoteIsLikedAndCollected>(
            ['note-interaction', noteId],
            (old) => ({ noteId, isLiked: old?.isLiked ?? liked, isCollected: ctx.prevCollected })
          );
        }
      }
      toast.error((err as Error).message || '收藏操作失败');
    },
  });

  // 仅在服务端首次返回 interactionStatus 时同步布尔态（不监听 isPending，彻底消除回弹闪烁）
  useEffect(() => {
    if (!interactionStatus) return;
    setLiked(interactionStatus.isLiked);
    setCollected(interactionStatus.isCollected);
  }, [interactionStatus]);

  // 乐观更新：关注（全局同步至 useInteractionStore，并在 RELATION-20004/20006 时自动自愈）
  const followMutation = useMutation({
    mutationFn: (nextFollow: boolean) =>
      nextFollow
        ? relationApi.follow(note!.creatorId)
        : relationApi.unfollow(note!.creatorId),
    onMutate: (nextFollow) => {
      const targetId = String(note!.creatorId);
      const prev = following;
      setFollowingUser(targetId, nextFollow);
      return { targetId, prev };
    },
    onSuccess: (_d, nextFollow) => {
      toast.success(nextFollow ? '关注成功' : '已取消关注');
      window.setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['user-profile'] });
        queryClient.invalidateQueries({ queryKey: ['following-list'] });
      }, 1200);
    },
    onError: (err, _v, ctx) => {
      if (ctx) {
        if (err instanceof ApiError && err.errorCode === 'RELATION-20004') {
          setFollowingUser(ctx.targetId, true);
          return;
        }
        if (err instanceof ApiError && err.errorCode === 'RELATION-20006') {
          setFollowingUser(ctx.targetId, false);
          return;
        }
        setFollowingUser(ctx.targetId, ctx.prev);
      }
      toast.error((err as Error).message || '关注操作失败');
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: () => noteApi.delete(noteId!),
    onSuccess: () => {
      toast.success('笔记已删除');
      closeNoteModal();
      queryClient.invalidateQueries({ queryKey: ['recommend-feed'] });
      queryClient.invalidateQueries({ queryKey: ['published-notes'] });
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const topNoteMutation = useMutation({
    mutationFn: () => noteApi.top(noteId!, !note?.isTop),
    onSuccess: () => {
      toast.success(note?.isTop ? '已取消置顶' : '已置顶到主页');
      queryClient.invalidateQueries({ queryKey: ['note-detail', noteId] });
      queryClient.invalidateQueries({ queryKey: ['published-notes'] });
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const onlyMeMutation = useMutation({
    mutationFn: () => noteApi.visibleOnlyMe(noteId!),
    onSuccess: () => {
      toast.success('已设为仅自己可见');
      queryClient.invalidateQueries({ queryKey: ['note-detail', noteId] });
      queryClient.invalidateQueries({ queryKey: ['published-notes'] });
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const isOwner = Boolean(currentUser && note && currentUser.userId === note.creatorId);
  const images = note?.imgUris ?? [];

  return (
    <Dialog open={Boolean(noteId)} onOpenChange={(v) => !v && closeNoteModal()}>
      <DialogContent className="h-[88vh] max-h-[820px] max-w-5xl overflow-hidden p-0">
        <DialogTitle className="sr-only">{note?.title || '笔记详情'}</DialogTitle>
        <DialogDescription className="sr-only">查看笔记正文、图片与社区评论</DialogDescription>

        {isLoading ? (
          <div className="flex h-full items-center justify-center text-sm text-neutral-400">
            加载笔记详情中...
          </div>
        ) : isError || !note ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
            <p className="text-sm font-medium text-neutral-700">
              {(error as Error)?.message || '笔记不存在或暂不可见'}
            </p>
            <Button variant="secondary" size="sm" onClick={closeNoteModal}>
              返回列表
            </Button>
          </div>
        ) : (
          <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-12">
            {/* 左侧：媒体区（多图轮播 / 视频播放） */}
            <div className="relative flex h-64 min-h-0 items-center justify-center overflow-hidden bg-neutral-950 md:col-span-7 md:h-full">
              {note.type === 1 && note.videoUri ? (
                <video
                  src={note.videoUri}
                  controls
                  className="max-h-full max-w-full object-contain"
                />
              ) : images.length > 0 ? (
                <>
                  <img
                    src={images[imgIdx] || images[0]}
                    alt={note.title}
                    className="max-h-full max-w-full object-contain select-none"
                  />
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setImgIdx((i) => (i - 1 + images.length) % images.length)}
                        className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xs transition hover:bg-black/70"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setImgIdx((i) => (i + 1) % images.length)}
                        className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xs transition hover:bg-black/70"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                      <div className="absolute right-4 top-4 rounded-full bg-black/50 px-2.5 py-0.5 text-xs text-white backdrop-blur-xs">
                        {imgIdx + 1} / {images.length}
                      </div>
                      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5">
                        {images.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setImgIdx(idx)}
                            className={cn(
                              'h-1.5 cursor-pointer rounded-full transition-all',
                              idx === imgIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
                            )}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="text-sm text-neutral-400">暂无媒体内容</div>
              )}
            </div>

            {/* 右侧：作者 + 正文 + 两级评论 + 互动操作栏（min-h-0 防止评论撑出弹窗裁切底部点赞栏） */}
            <div className="flex h-[calc(88vh-16rem)] min-h-0 flex-col overflow-hidden bg-white md:col-span-5 md:h-full">
              {/* 作者顶栏 */}
              <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3.5 pr-12">
                <button
                  type="button"
                  onClick={() => {
                    closeNoteModal();
                    navigate(`/user/${note.creatorId}`);
                  }}
                  className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
                >
                  <UserAvatar src={note.avatar} name={note.creatorName} size="md" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-neutral-900">
                      {note.creatorName || 'Luma用户'}
                    </div>
                    <div className="text-[11px] text-neutral-400">
                      {note.visible === 1 ? '仅自己可见 · ' : ''}
                      {note.updateTime}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5">
                  {!isOwner ? (
                    <Button
                      size="sm"
                      variant={following ? 'secondary' : 'primary'}
                      onClick={() => {
                        if (!token) return openLoginModal();
                        followMutation.mutate(!following);
                      }}
                    >
                      {following ? (
                        <>
                          <UserCheck className="h-3.5 w-3.5" /> 已关注
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3.5 w-3.5" /> 关注
                        </>
                      )}
                    </Button>
                  ) : (
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <Button variant="ghost" size="icon" aria-label="笔记管理">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content
                          align="end"
                          className="z-[60] min-w-[150px] rounded-xl border border-neutral-100 bg-white p-1.5 shadow-lg"
                        >
                          <DropdownMenu.Item
                            onSelect={() => topNoteMutation.mutate()}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-neutral-700 outline-none hover:bg-neutral-100"
                          >
                            <Pin className="h-3.5 w-3.5" />
                            {note.isTop ? '取消置顶' : '置顶笔记'}
                          </DropdownMenu.Item>
                          <DropdownMenu.Item
                            onSelect={() => onlyMeMutation.mutate()}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-neutral-700 outline-none hover:bg-neutral-100"
                          >
                            <EyeOff className="h-3.5 w-3.5" />
                            设为仅自己可见
                          </DropdownMenu.Item>
                          <DropdownMenu.Separator className="my-1 h-px bg-neutral-100" />
                          <DropdownMenu.Item
                            onSelect={() => deleteNoteMutation.mutate()}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-red-600 outline-none hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            删除笔记
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Root>
                  )}
                </div>
              </div>

              {/* 滚动区：正文 + 评论 */}
              <div className="flex-1 overflow-y-auto px-5 py-4">
                <h2 className="text-lg leading-snug font-bold text-neutral-900">
                  {note.title}
                </h2>
                {note.content && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-neutral-700">
                    {note.content}
                  </p>
                )}

                {note.topicName && (
                  <button
                    type="button"
                    onClick={() => {
                      closeNoteModal();
                      navigate(`/search?q=${encodeURIComponent(note.topicName!)}`);
                    }}
                    className="mt-3 inline-flex cursor-pointer items-center gap-0.5 rounded-full bg-[#fff1f3] px-3 py-1 text-xs font-medium text-[#ff2442] transition hover:bg-[#ffe1e6]"
                  >
                    <Hash className="h-3 w-3" />
                    {note.topicName}
                  </button>
                )}

                <div className="mt-5">
                  <CommentSection noteId={note.id} />
                </div>
              </div>

              {/* 底部互动栏 */}
              <div className="flex shrink-0 items-center justify-between border-t border-neutral-100 bg-white px-5 py-3">
                <div className="text-xs text-neutral-400">
                  乐观更新已启用 · 异步写入计数
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (!token) return openLoginModal();
                      if (likeMutation.isPending) return;
                      likeMutation.mutate(!liked);
                    }}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                      liked
                        ? 'border-[#ff2442]/30 bg-[#fff1f3] text-[#ff2442]'
                        : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                    )}
                  >
                    <Heart className={cn('h-4 w-4', liked && 'fill-current')} />
                    <span>{liked ? '已赞' : '点赞'}</span>
                    {likeCount > 0 && <span>{formatCount(likeCount)}</span>}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!token) return openLoginModal();
                      if (collectMutation.isPending) return;
                      collectMutation.mutate(!collected);
                    }}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                      collected
                        ? 'border-amber-300 bg-amber-50 text-amber-600'
                        : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                    )}
                  >
                    <Bookmark className={cn('h-4 w-4', collected && 'fill-current')} />
                    <span>{collected ? '已藏' : '收藏'}</span>
                    {collectCount > 0 && <span>{formatCount(collectCount)}</span>}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
