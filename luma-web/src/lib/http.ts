import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import type { ApiResponse, PageResponse } from '@/types/api';

export class ApiError extends Error {
  errorCode?: string;
  status?: number;

  constructor(message: string, errorCode?: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.errorCode = errorCode;
    this.status = status;
  }
}

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse<unknown>>) => {
    const status = error.response?.status;
    if (status === 401) {
      useAuthStore.getState().logoutLocal();
      useUiStore.getState().openLoginModal();
      toast.error('请先登录后再继续操作');
      return Promise.reject(new ApiError('未登录或登录已过期', 'UNAUTHORIZED', 401));
    }
    const serverMsg =
      error.response?.data?.message ||
      (error.code === 'ERR_NETWORK'
        ? '无法连接后端网关（可切换左下角 Mock 模式体验）'
        : error.message || '请求失败，请稍后重试');
    return Promise.reject(new ApiError(serverMsg, error.response?.data?.errorCode, status));
  }
);

export async function postJson<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig
): Promise<T> {
  const res = await httpClient.post<ApiResponse<T>>(url, data ?? {}, config);
  const body = res.data;
  if (!body.success) {
    throw new ApiError(body.message || '操作失败', body.errorCode, res.status);
  }
  return body.data;
}

export async function postPage<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig
): Promise<PageResponse<T>> {
  const res = await httpClient.post<PageResponse<T>>(url, data ?? {}, config);
  const body = res.data;
  if (!body.success) {
    throw new ApiError(body.message || '分页查询失败', body.errorCode, res.status);
  }
  return body;
}

export async function postForm<T>(
  url: string,
  formData: FormData,
  onUploadProgress?: (percent: number) => void
): Promise<T> {
  const res = await httpClient.post<ApiResponse<T>>(url, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (evt) => {
      if (onUploadProgress && evt.total) {
        onUploadProgress(Math.round((evt.loaded * 100) / evt.total));
      }
    },
  });
  const body = res.data;
  if (!body.success) {
    throw new ApiError(body.message || '上传失败', body.errorCode, res.status);
  }
  return body.data;
}
