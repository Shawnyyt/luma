import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import * as Tabs from '@radix-ui/react-tabs';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Flame, Hash, Search, Sparkles, UserCheck } from 'lucide-react';
import { agentApi } from '@/api/agent';
import { searchApi } from '@/api/search';
import { NoteCard } from '@/components/note/NoteCard';
import { UserAvatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useUiStore } from '@/store/useUiStore';
import { cn, parseNumericCount, sanitizeHighlightHtml } from '@/lib/utils';

const NOTE_TYPES: { value: 0 | 1 | null; label: string }[] = [
  { value: null, label: '全部类型' },
  { value: 0, label: '图文' },
  { value: 1, label: '视频' },
];

const SORTS: { value: 0 | 1 | 2 | 3 | null; label: string }[] = [
  { value: null, label: '综合排序' },
  { value: 0, label: '最新发布' },
  { value: 1, label: '最多点赞' },
  { value: 2, label: '最多评论' },
  { value: 3, label: '最多收藏' },
];

const TIME_RANGES: { value: 0 | 1 | 2 | null; label: string }[] = [
  { value: null, label: '不限时间' },
  { value: 0, label: '一天内' },
  { value: 1, label: '一周内' },
  { value: 2, label: '半年内' },
];

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const keyword = (searchParams.get('q') || '').trim();
  const navigate = useNavigate();
  const openNoteModal = useUiStore((s) => s.openNoteModal);
  const useMock = useSettingsStore((s) => s.useMock);

  const [tab, setTab] = useState<'note' | 'user'>('note');
  const [noteType, setNoteType] = useState<0 | 1 | null>(null);
  const [sort, setSort] = useState<0 | 1 | 2 | 3 | null>(null);
  const [timeRange, setTimeRange] = useState<0 | 1 | 2 | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [showAiSummary, setShowAiSummary] = useState(true);

  const { data: notePage, isLoading: notesLoading } = useQuery({
    queryKey: ['search-notes', keyword, noteType, sort, timeRange, pageNo, useMock],
    queryFn: () =>
      searchApi.searchNotes({
        keyword,
        pageNo,
        type: noteType,
        sort,
        publishTimeRange: timeRange,
      }),
    enabled: keyword.length > 0 && tab === 'note',
  });

  const { data: userPage, isLoading: usersLoading } = useQuery({
    queryKey: ['search-users', keyword, pageNo, useMock],
    queryFn: () => searchApi.searchUsers({ keyword, pageNo }),
    enabled: keyword.length > 0 && tab === 'user',
  });

  const { data: aiSummary, isLoading: summaryLoading } = useQuery({
    queryKey: ['agent-search-summary', keyword, noteType, useMock],
    queryFn: () => agentApi.searchSummary({ keyword, type: noteType }),
    enabled: keyword.length > 0 && showAiSummary,
  });

  const { data: trendingPage, isLoading: trendingLoading } = useQuery({
    queryKey: ['search-trending', useMock],
    queryFn: () => searchApi.trending({ pageNo: 1 }),
    enabled: keyword.length === 0,
  });

  const handleTopicClick = (rawTopic: string) => {
    const clean = rawTopic.replace(/\(\d+\)$/, '');
    setPageNo(1);
    setSearchParams({ q: clean });
  };

  // 无关键词时展示全站热度榜
  if (!keyword) {
    const trending = trendingPage?.data ?? [];
    return (
      <div>
        <div className="mb-5 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fff1f3] text-[#ff2442]">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-neutral-900">全站热搜与趋势榜</h1>
            <p className="text-xs text-neutral-500">
              在顶部输入关键词可体验 ES 高亮检索 + AI 搜索总结
            </p>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {['杭州', '咖啡', '极简桌面', '客厅改造', '富士直出', '露营', '法式吐司'].map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => setSearchParams({ q: kw })}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-neutral-100 px-3.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-[#fff1f3] hover:text-[#ff2442]"
            >
              <Search className="h-3 w-3" />
              {kw}
            </button>
          ))}
        </div>

        {trendingLoading ? (
          <div className="py-12 text-center text-sm text-neutral-400">正在加载趋势榜...</div>
        ) : (
          <div className="columns-2 gap-4 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5">
            {trending.map((item) => (
              <NoteCard
                key={item.noteId}
                note={{
                  noteId: item.noteId,
                  cover: item.cover,
                  title: item.title,
                  avatar: item.avatar,
                  nickname: item.nickname,
                  likeTotal: item.likeTotal,
                  source: 'trending',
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
        )}
      </div>
    );
  }

  const notes = notePage?.data ?? [];
  const users = userPage?.data ?? [];

  return (
    <div className="space-y-5">
      {/* AI 搜索总结卡片 */}
      <section className="overflow-hidden rounded-2xl border border-[#ff2442]/15 bg-gradient-to-br from-[#fff7f8] via-white to-orange-50/40 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ff2442] text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-neutral-900">
                AI Luma搜索总结 · 「{keyword}」
              </h2>
              <p className="text-[11px] text-neutral-500">
                由 Spring AI SearchSummarizeAgent 结合 ES 热门笔记与话题聚合生成
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowAiSummary((v) => !v)}
          >
            {showAiSummary ? '收起' : '展开 AI 总结'}
          </Button>
        </div>

        {showAiSummary && (
          <div className="mt-4">
            {summaryLoading ? (
              <div className="space-y-2 py-2">
                <div className="h-3.5 w-3/4 animate-pulse rounded bg-[#ff2442]/10" />
                <div className="h-3.5 w-5/6 animate-pulse rounded bg-[#ff2442]/10" />
                <div className="h-3.5 w-2/3 animate-pulse rounded bg-[#ff2442]/10" />
              </div>
            ) : aiSummary ? (
              <>
                {aiSummary.summary ? (
                  <div className="markdown-body">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {aiSummary.summary}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p className="rounded-xl bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-800">
                    AI 大模型暂未返回总结文本（请检查后端 <code>ZHIPU_API_KEY</code> 配置），
                    {aiSummary.notes?.length
                      ? `已为你召回 ${aiSummary.notes.length} 篇高热相关笔记：`
                      : '当前关键词暂未召回到相关笔记。'}
                  </p>
                )}

                {aiSummary.notes?.length > 0 && !aiSummary.summary && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {aiSummary.notes.slice(0, 5).map((n) => (
                      <button
                        key={String(n.noteId)}
                        type="button"
                        onClick={() =>
                          openNoteModal(String(n.noteId), {
                            likeTotal: n.likeTotal,
                            collectTotal: n.collectTotal,
                          })
                        }
                        className="cursor-pointer rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 ring-1 ring-neutral-200/80 transition hover:text-[#ff2442]"
                      >
                        {n.title}
                      </button>
                    ))}
                  </div>
                )}

                {aiSummary.relatedTopics?.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-neutral-400">相关热门话题：</span>
                    {aiSummary.relatedTopics.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => handleTopicClick(topic)}
                        className="inline-flex cursor-pointer items-center gap-0.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 ring-1 ring-neutral-200/80 transition hover:border-[#ff2442]/30 hover:text-[#ff2442]"
                      >
                        <Hash className="h-3 w-3 text-[#ff2442]" />
                        {topic}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-neutral-500">暂未获取到 AI 总结，请稍后重试。</p>
            )}
          </div>
        )}
      </section>

      {/* 笔记 / 用户 Tabs */}
      <Tabs.Root
        value={tab}
        onValueChange={(v) => {
          setTab(v as 'note' | 'user');
          setPageNo(1);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3">
          <Tabs.List className="flex gap-2">
            <Tabs.Trigger
              value="note"
              className="cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium text-neutral-500 transition data-[state=active]:bg-neutral-900 data-[state=active]:text-white"
            >
              笔记
            </Tabs.Trigger>
            <Tabs.Trigger
              value="user"
              className="cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium text-neutral-500 transition data-[state=active]:bg-neutral-900 data-[state=active]:text-white"
            >
              用户
            </Tabs.Trigger>
          </Tabs.List>

          {tab === 'note' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1 rounded-full bg-neutral-100 p-1">
                {NOTE_TYPES.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setNoteType(opt.value);
                      setPageNo(1);
                    }}
                    className={cn(
                      'cursor-pointer rounded-full px-2.5 py-1 transition',
                      noteType === opt.value
                        ? 'bg-white font-medium text-neutral-900 shadow-xs'
                        : 'text-neutral-500'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <select
                value={sort === null ? '' : String(sort)}
                onChange={(e) => {
                  setSort(e.target.value === '' ? null : (Number(e.target.value) as 0 | 1 | 2 | 3));
                  setPageNo(1);
                }}
                className="h-8 cursor-pointer rounded-full border border-neutral-200 bg-white px-3 text-xs text-neutral-700 outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s.label} value={s.value === null ? '' : String(s.value)}>
                    {s.label}
                  </option>
                ))}
              </select>

              <select
                value={timeRange === null ? '' : String(timeRange)}
                onChange={(e) => {
                  setTimeRange(e.target.value === '' ? null : (Number(e.target.value) as 0 | 1 | 2));
                  setPageNo(1);
                }}
                className="h-8 cursor-pointer rounded-full border border-neutral-200 bg-white px-3 text-xs text-neutral-700 outline-none"
              >
                {TIME_RANGES.map((t) => (
                  <option key={t.label} value={t.value === null ? '' : String(t.value)}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <Tabs.Content value="note" className="pt-5">
          {notesLoading ? (
            <div className="py-12 text-center text-sm text-neutral-400">正在检索笔记...</div>
          ) : notes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-200 py-14 text-center text-sm text-neutral-400">
              未找到与「{keyword}」相关的笔记
            </div>
          ) : (
            <div className="columns-2 gap-4 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5">
              {notes.map((item) => (
                <NoteCard
                  key={item.noteId}
                  note={{
                    noteId: item.noteId,
                    cover: item.cover,
                    title: item.title,
                    highlightTitle: item.highlightTitle,
                    avatar: item.avatar,
                    nickname: item.nickname,
                    likeTotal: item.likeTotal,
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
          )}
        </Tabs.Content>

        <Tabs.Content value="user" className="pt-5">
          {usersLoading ? (
            <div className="py-12 text-center text-sm text-neutral-400">正在搜索用户...</div>
          ) : users.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-200 py-14 text-center text-sm text-neutral-400">
              未找到与「{keyword}」相关的用户
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {users.map((u) => (
                <div
                  key={u.userId}
                  onClick={() => navigate(`/user/${u.userId}`)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-neutral-100 bg-white p-4 transition hover:border-neutral-200 hover:shadow-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar src={u.avatar} name={u.nickname} size="lg" />
                    <div className="min-w-0">
                      <div
                        className="es-highlight truncate text-sm font-semibold text-neutral-900"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeHighlightHtml(u.highlightNickname, u.nickname),
                        }}
                      />
                      <div className="mt-0.5 text-xs text-neutral-400">
                        Luma 号：{u.lumaId}
                      </div>
                      <div className="mt-1 text-xs text-neutral-500">
                        粉丝 {u.fansTotal} · 笔记 {u.noteTotal}
                      </div>
                    </div>
                  </div>
                  <Button variant="secondary" size="sm">
                    <UserCheck className="h-3.5 w-3.5" /> 主页
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
