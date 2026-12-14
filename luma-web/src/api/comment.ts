import { postJson, postPage } from '@/lib/http';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  mockChildCommentList,
  mockCommentList,
  mockDeleteComment,
  mockLikeComment,
  mockPublishComment,
} from '@/mock/mockEngine';
import type {
  ChildCommentItem,
  CommentItem,
  PublishCommentReq,
} from '@/types/api';

const isMock = () => useSettingsStore.getState().useMock;

export const commentApi = {
  publish: (req: PublishCommentReq) =>
    isMock() ? mockPublishComment(req) : postJson<void>('/comment/comment/publish', req),

  list: (noteId: string, pageNo = 1) =>
    isMock()
      ? mockCommentList(noteId, pageNo)
      : postPage<CommentItem>('/comment/comment/list', { noteId, pageNo }),

  childList: (parentCommentId: string, pageNo = 1) =>
    isMock()
      ? mockChildCommentList(parentCommentId, pageNo)
      : postPage<ChildCommentItem>('/comment/comment/child/list', { parentCommentId, pageNo }),

  like: (commentId: string) =>
    isMock()
      ? mockLikeComment(commentId, true)
      : postJson<void>('/comment/comment/like', { commentId }),

  unlike: (commentId: string) =>
    isMock()
      ? mockLikeComment(commentId, false)
      : postJson<void>('/comment/comment/unlike', { commentId }),

  delete: (commentId: string) =>
    isMock()
      ? mockDeleteComment(commentId)
      : postJson<void>('/comment/comment/delete', { commentId }),
};
