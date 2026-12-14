import { postJson } from '@/lib/http';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  mockLogin,
  mockLogout,
  mockSendVerificationCode,
  mockUpdatePassword,
} from '@/mock/mockEngine';
import type {
  SendVerificationCodeReq,
  UpdatePasswordReq,
  UserLoginReq,
} from '@/types/api';

const isMock = () => useSettingsStore.getState().useMock;

export const authApi = {
  sendVerificationCode: (req: SendVerificationCodeReq) =>
    isMock()
      ? mockSendVerificationCode(req.phone)
      : postJson<void>('/auth/verification/code/send', req),

  login: (req: UserLoginReq) =>
    isMock() ? mockLogin(req) : postJson<string>('/auth/login', req),

  logout: () => (isMock() ? mockLogout() : postJson<void>('/auth/logout')),

  updatePassword: (req: UpdatePasswordReq) =>
    isMock()
      ? mockUpdatePassword(req.newPassword)
      : postJson<void>('/auth/password/update', req),
};
