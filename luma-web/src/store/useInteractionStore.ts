import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface InteractionState {
  /** 本地缓存的评论点赞态（后端评论列表 VO 未返回 isLiked 字段时用于保持状态与切换取消点赞） */
  likedCommentIds: Record<string, boolean>;
  /** 本地缓存的笔记点赞态与计数偏移（用于卡片与详情弹窗即时联动，抹平 ES/MQ 异步计数延迟） */
  noteLikeState: Record<string, { liked: boolean; count: number }>;
  /** 当前登录用户已关注的用户 ID 映射（从 /relation/relation/following/list 实时同步） */
  followingUserIds: Record<string, boolean>;
  setCommentLiked: (commentId: string, liked: boolean) => void;
  setNoteLikeState: (noteId: string, liked: boolean, count: number) => void;
  setFollowingList: (userIds: string[]) => void;
  setFollowingUser: (userId: string, following: boolean) => void;
  clearAll: () => void;
}

export const useInteractionStore = create<InteractionState>()(
  persist(
    (set) => ({
      likedCommentIds: {},
      noteLikeState: {},
      followingUserIds: {},
      setCommentLiked: (commentId, liked) =>
        set((state) => ({
          likedCommentIds: { ...state.likedCommentIds, [commentId]: liked },
        })),
      setNoteLikeState: (noteId, liked, count) =>
        set((state) => ({
          noteLikeState: {
            ...state.noteLikeState,
            [noteId]: { liked, count: Math.max(0, count) },
          },
        })),
      setFollowingList: (userIds) => {
        const next: Record<string, boolean> = {};
        userIds.forEach((id) => {
          next[id] = true;
        });
        set({ followingUserIds: next });
      },
      setFollowingUser: (userId, following) =>
        set((state) => {
          const next = { ...state.followingUserIds };
          if (following) {
            next[userId] = true;
          } else {
            delete next[userId];
          }
          return { followingUserIds: next };
        }),
      clearAll: () =>
        set({ likedCommentIds: {}, noteLikeState: {}, followingUserIds: {} }),
    }),
    {
      name: 'luma-interactions',
    }
  )
);
