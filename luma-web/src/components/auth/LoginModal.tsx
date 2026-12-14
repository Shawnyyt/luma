import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Lock, Phone, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { authApi } from '@/api/auth';
import { userApi } from '@/api/user';
import { useAuthStore } from '@/store/useAuthStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useUiStore } from '@/store/useUiStore';

export function LoginModal() {
  const open = useUiStore((s) => s.loginModalOpen);
  const closeLoginModal = useUiStore((s) => s.closeLoginModal);
  const useMock = useSettingsStore((s) => s.useMock);
  const setToken = useAuthStore((s) => s.setToken);
  const setCurrentUser = useAuthStore((s) => s.setCurrentUser);
  const queryClient = useQueryClient();

  const [loginType, setLoginType] = useState<1 | 2>(1);
  const [phone, setPhone] = useState('13800138000');
  const [code, setCode] = useState('123456');
  const [password, setPassword] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleSendCode = async () => {
    if (!/^1\d{10}$/.test(phone.trim())) {
      toast.error('请输入 11 位有效手机号');
      return;
    }
    try {
      setSending(true);
      await authApi.sendVerificationCode({ phone: phone.trim() });
      setCountdown(60);
      toast.success(
        useMock ? 'Mock 验证码已发送（输入任意 6 位数字即可，如 123456）' : '验证码已发送，请注意查收'
      );
    } catch (err) {
      toast.error((err as Error).message || '验证码发送失败');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^1\d{10}$/.test(phone.trim())) {
      toast.error('请输入 11 位有效手机号');
      return;
    }
    if (loginType === 1 && !code.trim()) {
      toast.error('请输入短信验证码');
      return;
    }
    if (loginType === 2 && !password.trim()) {
      toast.error('请输入登录密码');
      return;
    }

    try {
      setSubmitting(true);
      const token = await authApi.login({
        phone: phone.trim(),
        type: loginType,
        code: loginType === 1 ? code.trim() : undefined,
        password: loginType === 2 ? password : undefined,
      });
      setToken(token);
      try {
        const profile = await userApi.findUserProfile();
        setCurrentUser(profile);
      } catch {
        // 即使主页接口暂未就绪也保留登录态
      }
      await queryClient.invalidateQueries();
      toast.success('欢迎回到 Luma');
      closeLoginModal();
    } catch (err) {
      toast.error((err as Error).message || '登录失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && closeLoginModal()}>
      <DialogContent className="max-w-md p-7">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ff2442] text-2xl font-extrabold text-white shadow-md shadow-[#ff2442]/25">
            L
          </div>
          <DialogTitle className="text-xl font-bold text-neutral-900">
            登录 Luma，记录生活灵感
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs text-neutral-500">
            未注册手机号验证通过后将自动创建账号
          </DialogDescription>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-full bg-neutral-100 p-1 text-sm">
          <button
            type="button"
            onClick={() => setLoginType(1)}
            className={`cursor-pointer rounded-full py-1.5 font-medium transition ${
              loginType === 1 ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500'
            }`}
          >
            验证码登录
          </button>
          <button
            type="button"
            onClick={() => setLoginType(2)}
            className={`cursor-pointer rounded-full py-1.5 font-medium transition ${
              loginType === 2 ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500'
            }`}
          >
            密码登录
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="请输入手机号"
              maxLength={11}
              className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50/70 pl-10 pr-4 text-sm outline-none transition focus:border-[#ff2442] focus:bg-white"
            />
          </div>

          {loginType === 1 ? (
            <div className="flex gap-2">
              <div className="relative flex-1">
                <ShieldCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="请输入 6 位验证码"
                  maxLength={6}
                  className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50/70 pl-10 pr-4 text-sm outline-none transition focus:border-[#ff2442] focus:bg-white"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={sending || countdown > 0}
                onClick={handleSendCode}
                className="shrink-0 rounded-xl px-4 text-xs"
              >
                {countdown > 0 ? `${countdown}s 后重试` : sending ? '发送中...' : '获取验证码'}
              </Button>
            </div>
          ) : (
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50/70 pl-10 pr-4 text-sm outline-none transition focus:border-[#ff2442] focus:bg-white"
              />
            </div>
          )}

          {useMock && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                当前为 <strong>Mock 演示模式</strong>，点击下方按钮即可一键登录体验全部交互（默认账号：秋水Luma）。
              </span>
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            disabled={submitting}
            className="mt-2 w-full rounded-xl font-semibold"
          >
            {submitting ? '登录中...' : '登录 / 注册'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
