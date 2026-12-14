import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Heart, MessageCircle, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { commentApi } from '@/api/comment';
import { ApiError } from '@/lib/http';
import { UserAvatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/store/useAuthStore';
import { useInteractionStore } from '@/store/useInteractionStore';
import { useUiStore } from '@/store/useUiStore';
import { cn, formatCount, formatRelativeTime } from '@/lib/utils';
import type { ChildCommentItem, CommentItem } from '@/types/api';

interface CommentSectionProps {
  noteId: string;
}

interface ReplyTarget {
  /** 被回复的评论 ID（提交给后端 replyCommentId） */
  id: string;
  /** 所属一级评论 ID（用于前端乐观挂载到对应的子评论区） */
  parentId: string;
  nickname: string;
}

interface PendingTopComment extends CommentItem {
  _tempId: string;
  _createdAt: number;
}

interface PendingChildComment extends ChildCommentItem {
  _tempId: string;
  _createdAt: number;
}

function ChildReplies({
  parentCommentId,
  total,
  pendingChildren,
  forceExpanded,
  deletedIds,
  nowMs,
  onReply,
  onDelete,
  currentUserId,
}: {
  parentCommentId: string;
  total: number;
  pendingChildren: PendingChildComment[];
  forceExpanded: boolean;
  deletedIds: Set<string>;
  nowMs: number;
  onReply: (target: ReplyTarget) => void;
  onDelete: (commentId: string) => void;
  currentUserId?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [pageNo, setPageNo] = useState(1);
  const likedCommentIds = useInteractionStore((s) => s.likedCommentIds);
  const setCommentLiked = useInteractionStore((s) => s.setCommentLiked);
  const [likeDeltaMap, setLikeDeltaMap] = useState<Record<string, number>>({});
  const queryClient = useQueryClient();
  const token = useAuthStore((s) => s.token);
  const openLoginModal = useUiStore((s) => s.openLoginModal);

  const isExpanded = expanded || forceExpanded;

  const { data, isLoading } = useQuery({
    queryKey: ['child-comments', parentCommentId, pageNo],
    queryFn: () => commentApi.childList(parentCommentId, pageNo),
    enabled: isExpanded,
  });

  const likeChildMutation = useMutation({
    mutationFn: ({ id, isLiked }: { id: string; isLiked: boolean }) =>
      isLiked ? commentApi.unlike(id) : commentApi.like(id),
    onMutate: ({ id, isLiked }) => {
      setCommentLiked(id, !isLiked);
      setLikeDeltaMap((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + (isLiked ? -1 : 1) }));
    },
    onError: (err, { id, isLiked }) => {
      if (err instanceof ApiError && err.errorCode === 'COMMENT-20002') {
        setCommentLiked(id, true);
        setLikeDeltaMap((prev) => ({ ...prev, [id]: 0 }));
        toast.info('您已点赞过该评论，再次点击可取消点赞');
        return;
      }
      if (err instanceof ApiError && err.errorCode === 'COMMENT-20003') {
        setCommentLiked(id, false);
        setLikeDeltaMap((prev) => ({ ...prev, [id]: 0 }));
        return;
      }
      setCommentLiked(id, isLiked);
      setLikeDeltaMap((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + (isLiked ? 1 : -1) }));
      toast.error((err as Error).message);
    },
    onSettled: (_d, _e, { id }) => {
      setTimeout(() => {
        queryClient
          .refetchQueries({ queryKey: ['child-comments', parentCommentId] })
          .finally(() => {
            setLikeDeltaMap((prev) => {
              const next = { ...prev };
              delete next[id];
              return next;
            });
          });
      }, 1500);
    },
  });

  const serverItems: ChildCommentItem[] = (data?.data ?? []).filter(
    (c) => !deletedIds.has(c.commentId)
  );

  // 去重：若后端已落库返回相同内容与用户的回复，自动隐藏对应的乐观占位条
  const visiblePending = pendingChildren.filter(
    (p) =>
      !serverItems.some(
        (s) => s.content === p.content && (!p.userId || s.userId === p.userId)
      )
  );

  const displayTotal = Math.max(total, serverItems.length) + visiblePending.length;
  if (displayTotal <= 0) return null;

  if (!isExpanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-900"
      >
        <span className="h-px w-4 bg-neutral-300" />
        展开 {displayTotal} 条回复
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
    );
  }

  const mergedItems: (ChildCommentItem & { _isPending?: boolean })[] = [
    ...serverItems,
    ...visiblePending.map((p) => ({ ...p, _isPending: true })),
  ];

  return (
    <div className="mt-2.5 space-y-2.5 border-l-2 border-neutral-100 pl-3">
      {isLoading && mergedItems.length === 0 && (
        <div className="text-xs text-neutral-400">加载回复中...</div>
      )}
      {mergedItems.map((child) => {
        const currLiked =
          likedCommentIds[child.commentId] !== undefined
            ? likedCommentIds[child.commentId]
            : Boolean(child.isLiked);
        const likeNum = Math.max(0, Number(child.likeTotal || 0) + (likeDeltaMap[child.commentId] ?? 0));

        return (
          <div key={child.commentId} className="flex gap-2">
            <UserAvatar src={child.avatar} name={child.nickname} size="xs" className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-medium text-neutral-700">{child.nickname}</span>
                {child.replyUserName && (
                  <span className="text-neutral-400">回复 {child.replyUserName}</span>
                )}
                {child._isPending && (
                  <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-400">
                    同步中
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[13px] leading-relaxed text-neutral-800">{child.content}</p>
              <div className="mt-1 flex items-center gap-3 text-[11px] text-neutral-400">
                <span>{formatRelativeTime(child.createTime, nowMs)}</span>
                {!child._isPending && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onReply({
                          id: child.commentId,
                          parentId: parentCommentId,
                          nickname: child.nickname,
                        })
                      }
                      className="cursor-pointer hover:text-neutral-700"
                    >
                      回复
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!token) return openLoginModal();
                        likeChildMutation.mutate({ id: child.commentId, isLiked: currLiked });
                      }}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-0.5 hover:text-[#ff2442]',
                        currLiked && 'text-[#ff2442]'
                      )}
                    >
                      <Heart className={cn('h-3 w-3', currLiked && 'fill-current')} />
                      {formatCount(likeNum)}
                    </button>
                    {currentUserId && currentUserId === child.userId && (
                      <button
                        type="button"
                        onClick={() => onDelete(child.commentId)}
                        className="cursor-pointer hover:text-red-500"
                      >
                        删除
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <div className="flex items-center gap-3">
        {data && pageNo < data.totalPage && (
          <button
            type="button"
            onClick={() => setPageNo((p) => p + 1)}
            className="cursor-pointer text-xs text-neutral-500 hover:text-neutral-900"
          >
            查看更多回复
          </button>
        )}
        {!forceExpanded && (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="cursor-pointer text-xs text-neutral-400 hover:text-neutral-700"
          >
            收起
          </button>
        )}
      </div>
    </div>
  );
}

export function CommentSection({ noteId }: CommentSectionProps) {
  const [pageNo, setPageNo] = useState(1);
  const [content, setContent] = useState('');
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [pendingTop, setPendingTop] = useState<PendingTopComment[]>([]);
  const [pendingReplies, setPendingReplies] = useState<Record<string, PendingChildComment[]>>({});
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({});
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());
  const likedCommentIds = useInteractionStore((s) => s.likedCommentIds);
  const setCommentLiked = useInteractionStore((s) => s.setCommentLiked);
  const [likeDeltaMap, setLikeDeltaMap] = useState<Record<string, number>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  // 每 30 秒刷新一次相对时间显示（刚刚 -> 1分钟前 -> 2分钟前 ...）
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const token = useAuthStore((s) => s.token);
  const currentUser = useAuthStore((s) => s.currentUser);
  const openLoginModal = useUiStore((s) => s.openLoginModal);
  const queryClient = useQueryClient();
  const timersRef = useRef<number[]>([]);

  // 切换笔记或卸载时清理延迟同步定时器与本地乐观态
  useEffect(() => {
    setPageNo(1);
    setReplyTarget(null);
    setPendingTop([]);
    setPendingReplies({});
    setExpandedParents({});
    setDeletedIds(new Set());
    setLikeDeltaMap({});
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, [noteId]);

  // 后端评论走 RocketMQ + 1s BufferTrigger 异步落库/计数，提交后进行多阶段静默回源对齐
  const scheduleReconcile = (parentId?: string) => {
    const delays = [400, 1500, 3200];
    delays.forEach((ms) => {
      const tid = window.setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['comments', noteId] });
        if (parentId) {
          queryClient.invalidateQueries({ queryKey: ['child-comments', parentId] });
        } else {
          queryClient.invalidateQueries({ queryKey: ['child-comments'] });
        }
      }, ms);
      timersRef.current.push(tid);
    });
  };

  const { data, isLoading } = useQuery({
    queryKey: ['comments', noteId, pageNo],
    queryFn: async () => {
      try {
        return await commentApi.list(noteId, pageNo);
      } catch (err) {
        // 后端在 t_note_count 尚无评论计数行时会返回 COMMENT-20001，前端按空评论列表优雅降级
        if (err instanceof ApiError && err.errorCode === 'COMMENT-20001') {
          return {
            success: true,
            data: [] as CommentItem[],
            pageNo,
            pageSize: 10,
            totalCount: 0,
            totalPage: 0,
          };
        }
        throw err;
      }
    },
  });

  const publishMutation = useMutation({
    mutationFn: (vars: { text: string; target: ReplyTarget | null }) =>
      commentApi.publish({
        noteId,
        content: vars.text,
        replyCommentId: vars.target?.id,
      }),
    onSuccess: (_res, vars) => {
      const now = Date.now();
      const pad = (n: number) => String(n).padStart(2, '0');
      const d = new Date(now);
      const nowStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      const tempId = `optimistic-${now}`;
      const authorId = currentUser?.userId || '';
      const authorName = currentUser?.nickname || '我';
      const authorAvatar = currentUser?.avatar || '';

      if (vars.target) {
        const parentId = vars.target.parentId;
        const optimisticChild: PendingChildComment = {
          _tempId: tempId,
          _createdAt: now,
          commentId: tempId,
          userId: authorId,
          avatar: authorAvatar,
          nickname: authorName,
          content: vars.text,
          createTime: nowStr,
          likeTotal: 0,
          replyUserName: vars.target.nickname,
        };
        setPendingReplies((prev) => ({
          ...prev,
          [parentId]: [...(prev[parentId] ?? []), optimisticChild],
        }));
        setExpandedParents((prev) => ({ ...prev, [parentId]: true }));
        scheduleReconcile(parentId);
      } else {
        const optimisticTop: PendingTopComment = {
          _tempId: tempId,
          _createdAt: now,
          commentId: tempId,
          userId: authorId,
          avatar: authorAvatar,
          nickname: authorName,
          content: vars.text,
          createTime: nowStr,
          likeTotal: 0,
          childCommentTotal: 0,
        };
        setPendingTop((prev) => [optimisticTop, ...prev]);
        scheduleReconcile();
      }

      setContent('');
      setReplyTarget(null);
      toast.success('评论发表成功');
    },
    onError: (err) => toast.error((err as Error).message || '评论失败'),
  });

  const deleteMutation = useMutation({
    mutationFn: (commentId: string) => commentApi.delete(commentId),
    onMutate: (commentId) => {
      setDeletedIds((prev) => {
        const next = new Set(prev);
        next.add(commentId);
        return next;
      });
    },
    onSuccess: () => {
      scheduleReconcile();
      toast.success('已删除评论');
    },
    onError: (err, commentId) => {
      setDeletedIds((prev) => {
        const next = new Set(prev);
        next.delete(commentId);
        return next;
      });
      toast.error((err as Error).message || '删除失败');
    },
  });

  const likeMutation = useMutation({
    mutationFn: ({ id, isLiked }: { id: string; isLiked: boolean }) =>
      isLiked ? commentApi.unlike(id) : commentApi.like(id),
    onMutate: ({ id, isLiked }) => {
      setCommentLiked(id, !isLiked);
      setLikeDeltaMap((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + (isLiked ? -1 : 1) }));
    },
    onError: (err, { id, isLiked }) => {
      if (err instanceof ApiError && err.errorCode === 'COMMENT-20002') {
        setCommentLiked(id, true);
        setLikeDeltaMap((prev) => ({ ...prev, [id]: 0 }));
        toast.info('您已点赞过该评论，再次点击可取消点赞');
        return;
      }
      if (err instanceof ApiError && err.errorCode === 'COMMENT-20003') {
        setCommentLiked(id, false);
        setLikeDeltaMap((prev) => ({ ...prev, [id]: 0 }));
        return;
      }
      setCommentLiked(id, isLiked);
      setLikeDeltaMap((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + (isLiked ? 1 : -1) }));
      toast.error((err as Error).message);
    },
    onSettled: (_d, _e, { id }) => {
      const tid = window.setTimeout(() => {
        queryClient
          .refetchQueries({ queryKey: ['comments', noteId] })
          .finally(() => {
            setLikeDeltaMap((prev) => {
              const next = { ...prev };
              delete next[id];
              return next;
            });
          });
      }, 1600);
      timersRef.current.push(tid);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      openLoginModal();
      return;
    }
    const text = content.trim();
    if (!text) {
      toast.error('写点什么再发送吧');
      return;
    }
    publishMutation.mutate({ text, target: replyTarget });
  };

  const serverComments: CommentItem[] = (data?.data ?? []).filter(
    (c) => !deletedIds.has(c.commentId)
  );

  // 去重：后端落库后在 serverComments 中出现同内容同用户评论时，自动替换掉乐观占位条
  const visiblePendingTop = pendingTop.filter(
    (p) =>
      !serverComments.some(
        (s) => s.content === p.content && (!p.userId || s.userId === p.userId)
      )
  );

  const mergedComments: (CommentItem & { _isPending?: boolean })[] = [
    ...visiblePendingTop.map((p) => ({ ...p, _isPending: true })),
    ...serverComments,
  ];

  const totalPendingRepliesCount = Object.values(pendingReplies).reduce(
    (acc, arr) => acc + arr.length,
    0
  );
  const displayTotalCount = Math.max(
    (data?.totalCount ?? 0) + visiblePendingTop.length + totalPendingRepliesCount - deletedIds.size,
    mergedComments.length
  );

  return (
    <div className="border-t border-neutral-100 pt-4">
      <div className="mb-3 flex items-center justify-between text-xs text-neutral-500">
        <span className="font-medium">共 {Math.max(0, displayTotalCount)} 条评论</span>
      </div>

      {/* 评论发布表单 */}
      <form onSubmit={handleSubmit} className="mb-4">
        {replyTarget && (
          <div className="mb-1.5 flex items-center justify-between rounded-lg bg-neutral-100 px-2.5 py-1 text-xs text-neutral-600">
            <span>正在回复 @{replyTarget.nickname}</span>
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              className="cursor-pointer text-neutral-400 hover:text-neutral-700"
            >
              取消
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={replyTarget ? `回复 @${replyTarget.nickname}...` : '说点什么，善语结善缘...'}
            className="h-9 flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 text-xs outline-none transition focus:border-[#ff2442] focus:bg-white"
          />
          <Button
            type="submit"
            size="sm"
            disabled={publishMutation.isPending}
            className="h-9 px-3.5"
          >
            <Send className="h-3.5 w-3.5" />
            发送
          </Button>
        </div>
      </form>

      {isLoading && mergedComments.length === 0 ? (
        <div className="py-6 text-center text-xs text-neutral-400">正在加载热评...</div>
      ) : mergedComments.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-neutral-400">
          <MessageCircle className="mb-2 h-7 w-7 opacity-40" />
          <p className="text-xs">还没有评论，快来抢沙发吧</p>
        </div>
      ) : (
        <div className="space-y-4">
          {mergedComments.map((item) => {
            const currLiked =
              likedCommentIds[item.commentId] !== undefined
                ? likedCommentIds[item.commentId]
                : Boolean(item.isLiked);
            const likeNum = Math.max(0, Number(item.likeTotal || 0) + (likeDeltaMap[item.commentId] ?? 0));

            return (
              <div key={item.commentId} className="flex gap-2.5">
                <UserAvatar src={item.avatar} name={item.nickname} size="sm" className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-neutral-600">{item.nickname}</span>
                      {item._isPending && (
                        <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-400">
                          同步中
                        </span>
                      )}
                    </div>
                    {!item._isPending && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!token) return openLoginModal();
                          likeMutation.mutate({
                            id: item.commentId,
                            isLiked: currLiked,
                          });
                        }}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1 text-xs text-neutral-400 transition hover:text-[#ff2442]',
                          currLiked && 'text-[#ff2442]'
                        )}
                      >
                        <Heart className={cn('h-3.5 w-3.5', currLiked && 'fill-current')} />
                        {formatCount(likeNum)}
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-neutral-900">{item.content}</p>
                  <div className="mt-1.5 flex items-center gap-3 text-[11px] text-neutral-400">
                    <span>{formatRelativeTime(item.createTime, nowMs)}</span>
                    {!item._isPending && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setReplyTarget({
                              id: item.commentId,
                              parentId: item.commentId,
                              nickname: item.nickname,
                            })
                          }
                          className="cursor-pointer hover:text-neutral-700"
                        >
                          回复
                        </button>
                        {currentUser?.userId === item.userId && (
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(item.commentId)}
                            className="inline-flex cursor-pointer items-center gap-0.5 hover:text-red-500"
                          >
                            <Trash2 className="h-3 w-3" /> 删除
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {!item._isPending && (
                    <ChildReplies
                      parentCommentId={item.commentId}
                      total={Number(item.childCommentTotal || 0)}
                      pendingChildren={pendingReplies[item.commentId] ?? []}
                      forceExpanded={Boolean(expandedParents[item.commentId])}
                      deletedIds={deletedIds}
                      nowMs={nowMs}
                      onReply={(target) => setReplyTarget(target)}
                      onDelete={(id) => deleteMutation.mutate(id)}
                      currentUserId={currentUser?.userId}
                    />
                  )}
                </div>
              </div>
            );
          })}

          {data && pageNo < data.totalPage && (
            <div className="pt-2 text-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPageNo((p) => p + 1)}
              >
                加载更多评论
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
