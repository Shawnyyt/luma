import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Tabs from '@radix-ui/react-tabs';
import {
  Edit3,
  KeyRound,
  PlusSquare,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '@/api/auth';
import { noteApi } from '@/api/note';
import { relationApi } from '@/api/relation';
import { userApi } from '@/api/user';
import { ApiError } from '@/lib/http';
import { NoteCard } from '@/components/note/NoteCard';
import { UserAvatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/Dialog';
import { useAuthStore } from '@/store/useAuthStore';
import { useInteractionStore } from '@/store/useInteractionStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useUiStore } from '@/store/useUiStore';
import { parseNumericCount } from '@/lib/utils';

export function ProfilePage() {
  const { userId: paramUserId } = useParams<{ userId?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const token = useAuthStore((s) => s.token);
  const currentUser = useAuthStore((s) => s.currentUser);
  const setCurrentUser = useAuthStore((s) => s.setCurrentUser);
  const useMock = useSettingsStore((s) => s.useMock);
  const openLoginModal = useUiStore((s) => s.openLoginModal);
  const openNoteModal = useUiStore((s) => s.openNoteModal);
  const followingUserIds = useInteractionStore((s) => s.followingUserIds);
  const setFollowingUser = useInteractionStore((s) => s.setFollowingUser);

  const isSelf = !paramUserId || (currentUser && paramUserId === currentUser.userId);
  const targetUserId = paramUserId || currentUser?.userId;

  const [activeTab, setActiveTab] = useState<'notes' | 'following' | 'fans'>('notes');

  // 编辑资料弹窗
  const [editOpen, setEditOpen] = useState(false);
  const [editNickname, setEditNickname] = useState('');
  const [editLumaId, setEditLumaId] = useState('');
  const [editIntro, setEditIntro] = useState('');
  const [editSex, setEditSex] = useState<number>(0);
  const [editAvatar, setEditAvatar] = useState<File | null>(null);

  // 修改密码弹窗
  const [pwdOpen, setPwdOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['user-profile', targetUserId || 'self', useMock],
    queryFn: () => userApi.findUserProfile(targetUserId ? { userId: targetUserId } : undefined),
    enabled: Boolean(targetUserId || token),
  });

  const resolvedUserId = profile?.userId || targetUserId;
  const following = Boolean(resolvedUserId && followingUserIds[String(resolvedUserId)]);

  useEffect(() => {
    if (profile && isSelf) {
      setCurrentUser(profile);
    }
  }, [profile, isSelf, setCurrentUser]);

  const { data: publishedRsp, isLoading: notesLoading } = useQuery({
    queryKey: ['published-notes', resolvedUserId, useMock],
    queryFn: () => noteApi.publishedList({ userId: resolvedUserId! }),
    enabled: Boolean(resolvedUserId),
  });

  const { data: followingPage } = useQuery({
    queryKey: ['following-list', resolvedUserId, useMock],
    queryFn: () => relationApi.followingList(resolvedUserId!, 1),
    enabled: Boolean(resolvedUserId) && activeTab === 'following',
  });

  const { data: fansPage } = useQuery({
    queryKey: ['fans-list', resolvedUserId, useMock],
    queryFn: () => relationApi.fansList(resolvedUserId!, 1),
    enabled: Boolean(resolvedUserId) && activeTab === 'fans',
  });

  const followMutation = useMutation({
    mutationFn: (nextFollow: boolean) =>
      nextFollow
        ? relationApi.follow(resolvedUserId!)
        : relationApi.unfollow(resolvedUserId!),
    onMutate: (nextFollow) => {
      const targetId = String(resolvedUserId!);
      const prev = following;
      setFollowingUser(targetId, nextFollow);
      return { targetId, prev };
    },
    onSuccess: (_d, nextFollow) => {
      toast.success(nextFollow ? '关注成功' : '已取消关注');
      window.setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['user-profile'] });
        queryClient.invalidateQueries({ queryKey: ['following-list'] });
        queryClient.invalidateQueries({ queryKey: ['fans-list'] });
      }, 1200);
    },
    onError: (err, _v, ctx) => {
      if (ctx) {
        if (err instanceof ApiError && err.errorCode === 'RELATION-20004') {
          setFollowingUser(ctx.targetId, true);
          return;
        }
        if (err instanceof ApiError && err.errorCode === 'RELATION-20006') {
          setFollowingUser(ctx.targetId, false);
          return;
        }
        setFollowingUser(ctx.targetId, ctx.prev);
      }
      toast.error((err as Error).message || '操作失败');
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      userApi.updateUserInfo({
        userId: resolvedUserId!,
        nickname: editNickname.trim(),
        lumaId: editLumaId.trim(),
        sex: editSex,
        introduction: editIntro.trim(),
        avatar: editAvatar,
      }),
    onSuccess: () => {
      toast.success('个人资料更新成功');
      setEditOpen(false);
      queryClient.invalidateQueries({ queryKey: ['user-profile'] });
    },
    onError: (err) => toast.error((err as Error).message || '更新失败'),
  });

  const updatePasswordMutation = useMutation({
    mutationFn: () => authApi.updatePassword({ newPassword }),
    onSuccess: () => {
      toast.success('密码修改成功');
      setNewPassword('');
      setPwdOpen(false);
    },
    onError: (err) => toast.error((err as Error).message || '修改密码失败'),
  });

  const openEditDialog = () => {
    if (!profile) return;
    setEditNickname(profile.nickname || '');
    setEditLumaId(profile.lumaId || '');
    setEditIntro(profile.introduction || '');
    setEditSex(profile.sex ?? 0);
    setEditAvatar(null);
    setEditOpen(true);
  };

  if (isSelf && !token) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-200 bg-neutral-50/70 px-6 py-20 text-center">
        <UserAvatar name="L" size="xl" />
        <h1 className="mt-4 text-lg font-bold text-neutral-900">登录后查看你的 Luma 主页</h1>
        <p className="mt-1 text-xs text-neutral-500">
          管理已发布笔记、收藏、关注关系与个人资料
        </p>
        <Button className="mt-5" onClick={openLoginModal}>
          立即登录 / 注册
        </Button>
      </div>
    );
  }

  if (profileLoading || !profile) {
    return <div className="py-16 text-center text-sm text-neutral-400">正在加载主页资料...</div>;
  }

  const publishedNotes = publishedRsp?.notes ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* 个人头部卡片 */}
      <section className="rounded-3xl border border-neutral-100 bg-gradient-to-br from-neutral-50 via-white to-[#fff5f6] p-6 md:p-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-5">
            <UserAvatar src={profile.avatar} name={profile.nickname} size="xl" />
            <div>
              <h1 className="text-2xl font-bold text-neutral-900">{profile.nickname}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-400">
                <span>Luma 号：{profile.lumaId}</span>
                {profile.age ? <span>· {profile.age} 岁</span> : null}
              </div>
              <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-neutral-600">
                {profile.introduction || '这个人很懒，还没有填写个人简介~'}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-5 text-sm">
                <button
                  type="button"
                  onClick={() => setActiveTab('following')}
                  className="cursor-pointer hover:text-[#ff2442]"
                >
                  <strong className="font-bold text-neutral-900">{profile.followingTotal}</strong>
                  <span className="ml-1 text-xs text-neutral-500">关注</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('fans')}
                  className="cursor-pointer hover:text-[#ff2442]"
                >
                  <strong className="font-bold text-neutral-900">{profile.fansTotal}</strong>
                  <span className="ml-1 text-xs text-neutral-500">粉丝</span>
                </button>
                <div>
                  <strong className="font-bold text-neutral-900">
                    {profile.likeAndCollectTotal}
                  </strong>
                  <span className="ml-1 text-xs text-neutral-500">获赞与收藏</span>
                </div>
                <div>
                  <strong className="font-bold text-neutral-900">{profile.noteTotal}</strong>
                  <span className="ml-1 text-xs text-neutral-500">笔记</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isSelf ? (
              <>
                <Button variant="outline" size="sm" onClick={openEditDialog}>
                  <Edit3 className="h-3.5 w-3.5" /> 编辑资料
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setPwdOpen(true)}>
                  <KeyRound className="h-3.5 w-3.5" /> 修改密码
                </Button>
                <Button size="sm" onClick={() => navigate('/publish')}>
                  <PlusSquare className="h-3.5 w-3.5" /> 发笔记
                </Button>
              </>
            ) : (
              <Button
                variant={following ? 'secondary' : 'primary'}
                onClick={() => {
                  if (!token) return openLoginModal();
                  followMutation.mutate(!following);
                }}
              >
                {following ? (
                  <>
                    <UserCheck className="h-4 w-4" /> 已关注
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" /> 关注
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* 内容 Tabs：笔记 / 关注 / 粉丝 */}
      <Tabs.Root
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'notes' | 'following' | 'fans')}
      >
        <Tabs.List className="flex gap-2 border-b border-neutral-100 pb-3">
          <Tabs.Trigger
            value="notes"
            className="cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium text-neutral-500 transition data-[state=active]:bg-neutral-900 data-[state=active]:text-white"
          >
            笔记 ({publishedNotes.length})
          </Tabs.Trigger>
          <Tabs.Trigger
            value="following"
            className="cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium text-neutral-500 transition data-[state=active]:bg-neutral-900 data-[state=active]:text-white"
          >
            关注
          </Tabs.Trigger>
          <Tabs.Trigger
            value="fans"
            className="cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium text-neutral-500 transition data-[state=active]:bg-neutral-900 data-[state=active]:text-white"
          >
            粉丝
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="notes" className="pt-5">
          {notesLoading ? (
            <div className="py-12 text-center text-sm text-neutral-400">正在加载笔记...</div>
          ) : publishedNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-200 py-14 text-center text-sm text-neutral-400">
              还没有发布过笔记
            </div>
          ) : (
            <div className="columns-2 gap-4 sm:columns-2 md:columns-3 lg:columns-4">
              {publishedNotes.map((n) => (
                <NoteCard
                  key={n.noteId}
                  note={{
                    noteId: n.noteId,
                    cover: n.cover,
                    title: n.title,
                    avatar: n.avatar || profile.avatar,
                    nickname: n.nickname || profile.nickname,
                    likeTotal: n.likeTotal,
                    type: n.type,
                    isTop: n.isTop,
                    isLiked: n.isLiked,
                  }}
                  onClick={(id) =>
                    openNoteModal(id, {
                      likeTotal: parseNumericCount(n.likeTotal),
                    })
                  }
                />
              ))}
            </div>
          )}
        </Tabs.Content>

        <Tabs.Content value="following" className="pt-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(followingPage?.data ?? []).map((u) => (
              <div
                key={u.userId}
                onClick={() => navigate(`/user/${u.userId}`)}
                className="flex cursor-pointer items-center gap-3 rounded-2xl border border-neutral-100 p-4 transition hover:border-neutral-200 hover:shadow-xs"
              >
                <UserAvatar src={u.avatar} name={u.nickname} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-neutral-900">
                    {u.nickname}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-neutral-500">
                    {u.introduction || '暂无简介'}
                  </p>
                </div>
              </div>
            ))}
            {(followingPage?.data ?? []).length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-neutral-200 py-12 text-center text-sm text-neutral-400">
                暂无关注用户
              </div>
            )}
          </div>
        </Tabs.Content>

        <Tabs.Content value="fans" className="pt-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(fansPage?.data ?? []).map((u) => (
              <div
                key={u.userId}
                onClick={() => navigate(`/user/${u.userId}`)}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-neutral-100 p-4 transition hover:border-neutral-200 hover:shadow-xs"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar src={u.avatar} name={u.nickname} size="lg" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-neutral-900">
                      {u.nickname}
                    </div>
                    <div className="mt-0.5 text-xs text-neutral-500">
                      粉丝 {u.fansTotal} · 笔记 {u.noteTotal}
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {(fansPage?.data ?? []).length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-neutral-200 py-12 text-center text-sm text-neutral-400">
                暂无粉丝
              </div>
            )}
          </div>
        </Tabs.Content>
      </Tabs.Root>

      {/* 编辑资料弹窗 */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md p-6">
          <DialogTitle className="text-lg font-bold text-neutral-900">编辑个人资料</DialogTitle>
          <DialogDescription className="mt-1 text-xs text-neutral-500">
            对应后端 multipart/form-data 接口 /user/user/update
          </DialogDescription>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateProfileMutation.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div>
              <label className="text-xs font-medium text-neutral-600">头像图片（可选）</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setEditAvatar(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-xs text-neutral-500 file:mr-3 file:rounded-full file:border-0 file:bg-neutral-100 file:px-3 file:py-1.5 file:text-xs file:font-medium hover:file:bg-neutral-200"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-600">昵称</label>
              <input
                type="text"
                value={editNickname}
                onChange={(e) => setEditNickname(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 px-3 text-sm outline-none focus:border-[#ff2442]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-600">Luma 号</label>
              <input
                type="text"
                value={editLumaId}
                onChange={(e) => setEditLumaId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 px-3 text-sm outline-none focus:border-[#ff2442]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-600">性别</label>
              <select
                value={editSex}
                onChange={(e) => setEditSex(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-[#ff2442]"
              >
                <option value={0}>女</option>
                <option value={1}>男</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-600">个人简介</label>
              <textarea
                rows={3}
                value={editIntro}
                onChange={(e) => setEditIntro(e.target.value)}
                className="mt-1 w-full resize-none rounded-xl border border-neutral-200 p-3 text-sm outline-none focus:border-[#ff2442]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={updateProfileMutation.isPending}>
                {updateProfileMutation.isPending ? '保存中...' : '保存修改'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* 修改密码弹窗 */}
      <Dialog open={pwdOpen} onOpenChange={setPwdOpen}>
        <DialogContent className="max-w-sm p-6">
          <DialogTitle className="text-lg font-bold text-neutral-900">修改登录密码</DialogTitle>
          <DialogDescription className="mt-1 text-xs text-neutral-500">
            设置新密码后可使用手机号 + 密码方式登录
          </DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newPassword.length < 6) {
                toast.error('密码长度至少 6 位');
                return;
              }
              updatePasswordMutation.mutate();
            }}
            className="mt-4 space-y-4"
          >
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="请输入 6 位以上新密码"
              className="h-10 w-full rounded-xl border border-neutral-200 px-3 text-sm outline-none focus:border-[#ff2442]"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setPwdOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={updatePasswordMutation.isPending}>
                确认修改
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
