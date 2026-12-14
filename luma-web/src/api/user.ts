import { postForm, postJson } from '@/lib/http';
import { useSettingsStore } from '@/store/useSettingsStore';
import { mockFindUserProfile, mockUpdateUserInfo } from '@/mock/mockEngine';
import type {
  FindUserProfileReq,
  FindUserProfileRsp,
  UpdateUserInfoPayload,
} from '@/types/api';

const isMock = () => useSettingsStore.getState().useMock;

export const userApi = {
  findUserProfile: (req?: FindUserProfileReq) =>
    isMock()
      ? mockFindUserProfile(req?.userId)
      : postJson<FindUserProfileRsp>('/user/user/profile', req ?? {}),

  updateUserInfo: (payload: UpdateUserInfoPayload) => {
    if (isMock()) return mockUpdateUserInfo(payload);

    const formData = new FormData();
    formData.append('userId', payload.userId);
    if (payload.nickname !== undefined) formData.append('nickname', payload.nickname);
    if (payload.lumaId !== undefined) formData.append('lumaId', payload.lumaId);
    if (payload.sex !== undefined) formData.append('sex', String(payload.sex));
    if (payload.birthday) formData.append('birthday', payload.birthday);
    if (payload.introduction !== undefined) formData.append('introduction', payload.introduction);
    if (payload.avatar) formData.append('avatar', payload.avatar);
    if (payload.backgroundImg) formData.append('backgroundImg', payload.backgroundImg);

    return postForm<void>('/user/user/update', formData);
  },
};
