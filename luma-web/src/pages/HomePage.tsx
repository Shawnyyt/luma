import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Flame, RefreshCw, Sparkles, TrendingUp, Users } from 'lucide-react';
import { recommendApi } from '@/api/search';
import { NoteCard } from '@/components/note/NoteCard';
import { Button } from '@/components/ui/Button';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useUiStore } from '@/store/useUiStore';
import { cn, parseNumericCount } from '@/lib/utils';

type ChannelType = 0 | 1 | 2 | 3;

const CHANNELS: { type: ChannelType; label: string; icon: typeof Sparkles; desc: string }[] = [
  { type: 0, label: '综合推荐', icon: Sparkles, desc: '关注 + 兴趣话题 + 热度三路召回' },
  { type: 1, label: '全站热度', icon: Flame, desc: 'ES function_score 互动热度与时间衰减' },
  { type: 2, label: '关注动态', icon: Users, desc: '来自你关注的创作者最新笔记' },
  { type: 3, label: '兴趣话题', icon: TrendingUp, desc: '基于点赞与收藏画像的 Top 话题推荐' },
];

export function HomePage() {
  const [channel, setChannel] = useState<ChannelType>(0);
  const openNoteModal = useUiStore((s) => s.openNoteModal);
  const useMock = useSettingsStore((s) => s.useMock);
  const setUseMock = useSettingsStore((s) => s.setUseMock);

  const {
    data,
    isLoading,
    isError,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
    isRefetching,
  } = useInfiniteQuery({
    queryKey: ['recommend-feed', channel, useMock],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => recommendApi.feed({ pageNo: pageParam, type: channel }),
    getNextPageParam: (lastPage) =>
      lastPage.pageNo < lastPage.totalPage ? lastPage.pageNo + 1 : undefined,
  });

  const notes = data?.pages.flatMap((p) => p.data ?? []) ?? [];
  const activeChannelMeta = CHANNELS.find((c) => c.type === channel)!;

  return (
    <div>
      {/* 频道切换栏 */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {CHANNELS.map(({ type, label, icon: Icon }) => {
            const active = channel === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setChannel(type)}
                className={cn(
                  'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition',
                  active
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200/75 hover:text-neutral-900'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-neutral-400">
          <span className="hidden lg:inline">{activeChannelMeta.desc}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="text-neutral-500"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isRefetching && 'animate-spin')} />
            刷新
          </Button>
        </div>
      </div>

      {/* 骨架屏 */}
      {isLoading ? (
        <div className="columns-2 gap-4 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="mb-4 break-inside-avoid">
              <div
                className="animate-pulse rounded-2xl bg-neutral-100"
                style={{ height: idx % 2 === 0 ? 250 : 310 }}
              />
              <div className="mt-2.5 h-4 w-4/5 animate-pulse rounded bg-neutral-100" />
              <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-neutral-100" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-200 bg-neutral-50/70 px-6 py-16 text-center">
          <p className="text-base font-semibold text-neutral-800">获取推荐流失败</p>
          <p className="mt-1.5 max-w-md text-xs text-neutral-500">
            {(error as Error)?.message || '请检查后端网关是否已启动'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              重试请求
            </Button>
            {!useMock && (
              <Button size="sm" onClick={() => setUseMock(true)}>
                切换至 Mock 演示模式
              </Button>
            )}
          </div>
        </div>
      ) : notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-200 bg-neutral-50/60 px-6 py-16 text-center">
          <Sparkles className="mb-3 h-8 w-8 text-neutral-300" />
          <p className="text-sm font-medium text-neutral-700">当前频道暂时还没有笔记</p>
          <p className="mt-1 text-xs text-neutral-400">
            {channel === 2
              ? '去发现页关注几位感兴趣的创作者，或切换至综合推荐'
              : '试试切换其他推荐频道或发布你的第一篇笔记'}
          </p>
        </div>
      ) : (
        <>
          {/* 小红书风格多列瀑布流 */}
          <div className="columns-2 gap-4 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5">
            {notes.map((item) => (
              <NoteCard
                key={item.noteId}
                note={{
                  noteId: item.noteId,
                  cover: item.cover,
                  title: item.title,
                  avatar: item.avatar,
                  nickname: item.nickname,
                  likeTotal: item.likeTotal,
                  source: item.source,
                }}
                onClick={(id) =>
                  openNoteModal(id, {
                    likeTotal: parseNumericCount(item.likeTotal),
                    collectTotal: parseNumericCount(item.collectTotal),
                  })
                }
              />
            ))}
          </div>

          <div className="mt-6 flex justify-center">
            {hasNextPage ? (
              <Button
                variant="outline"
                disabled={isFetchingNextPage}
                onClick={() => fetchNextPage()}
              >
                {isFetchingNextPage ? '加载中...' : '加载更多灵感'}
              </Button>
            ) : (
              <span className="text-xs text-neutral-400">已经到底啦，去发布一篇新笔记吧</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
