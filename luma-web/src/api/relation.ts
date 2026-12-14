import { postJson, postPage } from '@/lib/http';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  mockFansList,
  mockFollowingList,
  mockFollowUser,
  mockUnfollowUser,
} from '@/mock/mockEngine';
import type { FansUserItem, FollowingUserItem } from '@/types/api';

const isMock = () => useSettingsStore.getState().useMock;

export const relationApi = {
  follow: (followUserId: string) =>
    isMock()
      ? mockFollowUser(followUserId)
      : postJson<void>('/relation/relation/follow', { followUserId }),

  unfollow: (unfollowUserId: string) =>
    isMock()
      ? mockUnfollowUser(unfollowUserId)
      : postJson<void>('/relation/relation/unfollow', { unfollowUserId }),

  followingList: (userId: string, pageNo = 1) =>
    isMock()
      ? mockFollowingList(userId, pageNo)
      : postPage<FollowingUserItem>('/relation/relation/following/list', { userId, pageNo }),

  fansList: (userId: string, pageNo = 1) =>
    isMock()
      ? mockFansList(userId, pageNo)
      : postPage<FansUserItem>('/relation/relation/fans/list', { userId, pageNo }),
};
