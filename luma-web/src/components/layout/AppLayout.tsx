import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Compass,
  Database,
  LogOut,
  PlusSquare,
  Search,
  Server,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '@/api/auth';
import { relationApi } from '@/api/relation';
import { searchApi } from '@/api/search';
import { userApi } from '@/api/user';
import { LoginModal } from '@/components/auth/LoginModal';
import { NoteDetailModal } from '@/components/note/NoteDetailModal';
import { UserAvatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { useAuthStore } from '@/store/useAuthStore';
import { useInteractionStore } from '@/store/useInteractionStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useUiStore } from '@/store/useUiStore';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/', label: '发现', icon: Compass, end: true },
  { to: '/search', label: '搜索', icon: Search, end: false },
  { to: '/publish', label: '发布', icon: PlusSquare, end: false },
  { to: '/agent', label: 'AI 创作', icon: Sparkles, end: false },
  { to: '/profile', label: '我的', icon: User, end: false },
];

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const token = useAuthStore((s) => s.token);
  const currentUser = useAuthStore((s) => s.currentUser);
  const setCurrentUser = useAuthStore((s) => s.setCurrentUser);
  const logoutLocal = useAuthStore((s) => s.logoutLocal);

  const useMock = useSettingsStore((s) => s.useMock);
  const setUseMock = useSettingsStore((s) => s.setUseMock);

  const openLoginModal = useUiStore((s) => s.openLoginModal);
  const searchHistory = useUiStore((s) => s.searchHistory);
  const addSearchHistory = useUiStore((s) => s.addSearchHistory);
  const clearSearchHistory = useUiStore((s) => s.clearSearchHistory);

  const [keyword, setKeyword] = useState('');
  const [debouncedKw, setDebouncedKw] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  // 登录态下自动拉取当前用户主页资料，并同步真实关注列表（供详情弹窗/主页准确展示“已关注”）
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const profile = await userApi.findUserProfile();
        if (cancelled) return;
        setCurrentUser(profile);

        if (profile?.userId) {
          const allIds: string[] = [];
          const firstPage = await relationApi.followingList(profile.userId, 1);
          if (cancelled) return;
          (firstPage.data ?? []).forEach((u) => allIds.push(String(u.userId)));

          const maxPages = Math.min(firstPage.totalPage || 1, 10);
          for (let p = 2; p <= maxPages; p++) {
            const nextPage = await relationApi.followingList(profile.userId, p);
            if (cancelled) return;
            (nextPage.data ?? []).forEach((u) => allIds.push(String(u.userId)));
          }
          useInteractionStore.getState().setFollowingList(allIds);
        }
      } catch {
        // 忽略启动阶段网络不可达
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, useMock, setCurrentUser]);

  // 搜索框防抖
  useEffect(() => {
    const t = setTimeout(() => setDebouncedKw(keyword.trim()), 200);
    return () => clearTimeout(t);
  }, [keyword]);

  // 点击外部收起搜索建议
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // 路由回到 /search 时同步 URL 参数
  useEffect(() => {
    if (location.pathname === '/search') {
      const q = new URLSearchParams(location.search).get('q') || '';
      setKeyword(q);
    }
  }, [location.pathname, location.search]);

  const { data: suggestions = [] } = useQuery({
    queryKey: ['search-suggest', debouncedKw, useMock],
    queryFn: () => searchApi.suggest(debouncedKw),
    enabled: searchFocused && debouncedKw.length > 0,
  });

  const submitSearch = (kw: string) => {
    const trimmed = kw.trim();
    if (!trimmed) return;
    addSearchHistory(trimmed);
    setKeyword(trimmed);
    setSearchFocused(false);
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleToggleMock = (checked: boolean) => {
    setUseMock(checked);
    queryClient.clear();
    toast.info(
      checked
        ? '已切换至 Mock 演示模式（离线可完整体验全部页面）'
        : '已切换至真实微服务网关模式（/api → localhost:8000）'
    );
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // 即使后端已过期也清理本地态
    }
    logoutLocal();
    useInteractionStore.getState().clearAll();
    queryClient.clear();
    toast.success('已退出登录');
  };

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      {/* 顶部栏（桌面 + 移动） */}
      <header className="sticky top-0 z-30 border-b border-neutral-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-6">
          {/* 品牌 Logo */}
          <NavLink to="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff2442] text-lg font-extrabold text-white shadow-sm shadow-[#ff2442]/30">
              L
            </div>
            <div className="hidden sm:block">
              <div className="text-base leading-none font-bold tracking-tight">Luma</div>
              <div className="mt-0.5 text-[10px] text-neutral-400">LIFE COMMUNITY</div>
            </div>
          </NavLink>

          {/* 全局搜索框 + ES Suggest 下拉 */}
          <div ref={searchBoxRef} className="relative flex-1 max-w-xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitSearch(keyword);
              }}
              className="relative flex items-center"
            >
              <input
                type="text"
                value={keyword}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜索笔记、话题、创作者，或让 AI 为你总结..."
                className="h-10 w-full rounded-full bg-neutral-100 pl-4 pr-18 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:bg-neutral-50 focus:ring-2 focus:ring-[#ff2442]/20"
              />
              {keyword && (
                <button
                  type="button"
                  onClick={() => setKeyword('')}
                  className="absolute right-10 cursor-pointer p-1 text-neutral-400 hover:text-neutral-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="submit"
                aria-label="搜索"
                className="absolute right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-neutral-500 transition hover:bg-neutral-200/70 hover:text-neutral-900"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>

            {searchFocused && (
              <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-2xl border border-neutral-100 bg-white p-3 shadow-xl">
                {debouncedKw.length > 0 && suggestions.length > 0 ? (
                  <div>
                    <div className="mb-1.5 px-2 text-[11px] font-medium text-neutral-400">
                      搜索建议
                    </div>
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => submitSearch(s)}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm text-neutral-700 transition hover:bg-neutral-100"
                      >
                        <Search className="h-3.5 w-3.5 text-neutral-400" />
                        <span className="truncate">{s}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div>
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-xs font-medium text-neutral-500">最近搜索</span>
                      {searchHistory.length > 0 && (
                        <button
                          type="button"
                          onClick={clearSearchHistory}
                          className="cursor-pointer text-[11px] text-neutral-400 hover:text-neutral-700"
                        >
                          清空
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {searchHistory.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => submitSearch(h)}
                          className="cursor-pointer rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-700 transition hover:bg-neutral-200"
                        >
                          {h}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 右侧登录态 & 快捷模式切换 */}
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleToggleMock(!useMock)}
              title="点击切换 Mock 演示 / 真实微服务网关模式"
              className={cn(
                'hidden cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition hover:opacity-80 sm:inline-flex',
                useMock
                  ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70'
                  : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  useMock ? 'bg-amber-500' : 'bg-emerald-500'
                )}
              />
              {useMock ? 'Mock 演示' : '真实网关'}
            </button>

            {token ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className="flex cursor-pointer items-center gap-2 rounded-full py-1 pl-1 pr-2.5 transition hover:bg-neutral-100"
                >
                  <UserAvatar
                    src={currentUser?.avatar}
                    name={currentUser?.nickname || '我'}
                    size="sm"
                  />
                  <span className="hidden max-w-[90px] truncate text-sm font-medium sm:inline">
                    {currentUser?.nickname || '我的主页'}
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleLogout}
                  title="退出登录"
                  aria-label="退出登录"
                >
                  <LogOut className="h-4 w-4 text-neutral-500" />
                </Button>
              </div>
            ) : (
              <Button size="sm" onClick={openLoginModal}>
                登录 / 注册
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* 主体：左侧固定导航栏 + 右侧内容画布 */}
      <div className="mx-auto flex max-w-[1440px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 flex-col justify-between border-r border-neutral-100 px-3 py-5 md:flex">
          <nav className="space-y-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-full px-4 py-3 text-[15px] font-medium transition',
                    isActive
                      ? 'bg-neutral-100 font-semibold text-neutral-950'
                      : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={cn('h-5 w-5', isActive ? 'text-[#ff2442]' : 'text-neutral-500')}
                    />
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Mock / 真实网关热切换面板 */}
          <div className="rounded-2xl border border-neutral-100 bg-neutral-50/80 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800">
                {useMock ? (
                  <Database className="h-3.5 w-3.5 text-amber-600" />
                ) : (
                  <Server className="h-3.5 w-3.5 text-emerald-600" />
                )}
                <span>Mock 开关</span>
              </div>
              <Switch
                checked={useMock}
                onCheckedChange={handleToggleMock}
                ariaLabel="切换 Mock 数据模式"
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
              {useMock
                ? '当前使用内置模拟数据，无需启动微服务即可完整交互。'
                : '当前直连网关 /api → localhost:8000，请确保后端服务已启动。'}
            </p>
          </div>
        </aside>

        {/* 页面内容区 */}
        <main className="min-w-0 flex-1 px-4 py-5 pb-24 md:px-7 md:py-6 md:pb-10">
          <Outlet />
        </main>
      </div>

      {/* 移动端底部导航栏 */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-neutral-100 bg-white/95 py-2 backdrop-blur-md md:hidden">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium',
                isActive ? 'text-[#ff2442]' : 'text-neutral-500'
              )
            }
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* 全局弹窗挂载 */}
      <LoginModal />
      <NoteDetailModal />
    </div>
  );
}
