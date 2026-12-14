import { postForm, postJson } from '@/lib/http';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  mockCollectNote,
  mockDeleteNote,
  mockFindNoteDetail,
  mockFindPublishedNotes,
  mockIsLikedAndCollected,
  mockLikeNote,
  mockPublishNote,
  mockTopNote,
  mockUncollectNote,
  mockUnlikeNote,
  mockUpdateNote,
  mockUploadFile,
  mockVisibleOnlyMe,
} from '@/mock/mockEngine';
import type {
  FindPublishedNoteListReq,
  FindPublishedNoteListRsp,
  NoteDetail,
  NoteIsLikedAndCollected,
  PublishNoteReq,
  UpdateNoteReq,
} from '@/types/api';

const isMock = () => useSettingsStore.getState().useMock;

export const noteApi = {
  publish: (req: PublishNoteReq) =>
    isMock() ? mockPublishNote(req) : postJson<void>('/note/note/publish', req),

  detail: (id: string) =>
    isMock() ? mockFindNoteDetail(id) : postJson<NoteDetail>('/note/note/detail', { id }),

  update: (req: UpdateNoteReq) =>
    isMock() ? mockUpdateNote(req) : postJson<void>('/note/note/update', req),

  delete: (id: string) =>
    isMock() ? mockDeleteNote(id) : postJson<void>('/note/note/delete', { id }),

  visibleOnlyMe: (id: string) =>
    isMock() ? mockVisibleOnlyMe(id) : postJson<void>('/note/note/visible/onlyme', { id }),

  top: (id: string, isTop: boolean) =>
    isMock() ? mockTopNote(id, isTop) : postJson<void>('/note/note/top', { id, isTop }),

  like: (id: string) =>
    isMock() ? mockLikeNote(id) : postJson<void>('/note/note/like', { id }),

  unlike: (id: string) =>
    isMock() ? mockUnlikeNote(id) : postJson<void>('/note/note/unlike', { id }),

  collect: (id: string) =>
    isMock() ? mockCollectNote(id) : postJson<void>('/note/note/collect', { id }),

  uncollect: (id: string) =>
    isMock() ? mockUncollectNote(id) : postJson<void>('/note/note/uncollect', { id }),

  isLikedAndCollected: (noteId: string) =>
    isMock()
      ? mockIsLikedAndCollected(noteId)
      : postJson<NoteIsLikedAndCollected>('/note/note/isLikedAndCollectedData', { noteId }),

  publishedList: (req: FindPublishedNoteListReq) =>
    isMock()
      ? mockFindPublishedNotes(req)
      : postJson<FindPublishedNoteListRsp>('/note/note/published/list', req),
};

export const ossApi = {
  uploadFile: async (file: File, onProgress?: (percent: number) => void): Promise<string> => {
    if (isMock()) {
      onProgress?.(100);
      return mockUploadFile(file);
    }
    const formData = new FormData();
    formData.append('file', file);
    return postForm<string>('/oss/file/upload', formData, onProgress);
  },
};
