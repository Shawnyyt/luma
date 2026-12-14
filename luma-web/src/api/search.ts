import { postJson, postPage } from '@/lib/http';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  mockRecommendFeed,
  mockSearchNotes,
  mockSearchUsers,
  mockSuggestNotes,
  mockTrendingNotes,
} from '@/mock/mockEngine';
import type {
  RecommendNoteItem,
  RecommendNoteReq,
  SearchNoteItem,
  SearchNoteReq,
  SearchUserItem,
  SearchUserReq,
  TrendingNoteReq,
} from '@/types/api';

const isMock = () => useSettingsStore.getState().useMock;

export const recommendApi = {
  feed: (req: RecommendNoteReq) =>
    isMock()
      ? mockRecommendFeed(req)
      : postPage<RecommendNoteItem>('/recommend/recommend/feed', req),
};

export const searchApi = {
  searchNotes: (req: SearchNoteReq) =>
    isMock() ? mockSearchNotes(req) : postPage<SearchNoteItem>('/search/search/note', req),

  searchUsers: (req: SearchUserReq) =>
    isMock() ? mockSearchUsers(req) : postPage<SearchUserItem>('/search/search/user', req),

  suggest: (keyword: string) =>
    isMock()
      ? mockSuggestNotes(keyword)
      : postJson<string[]>('/search/search/note/suggest', { keyword }),

  trending: (req: TrendingNoteReq) =>
    isMock()
      ? mockTrendingNotes(req)
      : postPage<SearchNoteItem>('/search/search/note/trending', req),
};
