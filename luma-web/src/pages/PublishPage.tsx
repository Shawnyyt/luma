import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Film,
  Hash,
  ImagePlus,
  Link as LinkIcon,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { noteApi, ossApi } from '@/api/note';
import { streamAgentChat } from '@/lib/sse';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { cn, PRESET_TOPICS } from '@/lib/utils';

export function PublishPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const token = useAuthStore((s) => s.token);
  const openLoginModal = useUiStore((s) => s.openLoginModal);

  const [noteType, setNoteType] = useState<0 | 1>(0);
  const [imgUris, setImgUris] = useState<string[]>([]);
  const [imgUrlInput, setImgUrlInput] = useState('');
  const [videoUri, setVideoUri] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [topicId, setTopicId] = useState<string>(PRESET_TOPICS[0].id);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // 侧边栏 AI 写作辅助状态
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiDraft, setAiDraft] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const publishMutation = useMutation({
    mutationFn: () =>
      noteApi.publish({
        type: noteType,
        imgUris: noteType === 0 ? imgUris : undefined,
        videoUri: noteType === 1 ? videoUri.trim() : undefined,
        title: title.trim(),
        content: content.trim(),
        topicId,
      }),
    onSuccess: () => {
      toast.success('笔记发布成功！');
      queryClient.invalidateQueries({ queryKey: ['recommend-feed'] });
      queryClient.invalidateQueries({ queryKey: ['published-notes'] });
      navigate('/');
    },
    onError: (err) => toast.error((err as Error).message || '发布失败'),
  });

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!token) {
      openLoginModal();
      return;
    }

    try {
      setUploading(true);
      if (noteType === 0) {
        const remain = Math.max(0, 8 - imgUris.length);
        const selected = Array.from(files).slice(0, remain);
        if (selected.length === 0) {
          toast.warning('图文笔记最多上传 8 张图片');
          return;
        }
        const uploaded: string[] = [];
        for (const f of selected) {
          const url = await ossApi.uploadFile(f, setUploadProgress);
          uploaded.push(url);
        }
        setImgUris((prev) => [...prev, ...uploaded]);
        toast.success(`成功上传 ${uploaded.length} 张图片`);
      } else {
        const url = await ossApi.uploadFile(files[0], setUploadProgress);
        setVideoUri(url);
        toast.success('视频上传成功');
      }
    } catch (err) {
      toast.error((err as Error).message || '文件上传失败');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const addImageByUrl = () => {
    const trimmed = imgUrlInput.trim();
    if (!trimmed) return;
    if (imgUris.length >= 8) {
      toast.warning('最多添加 8 张图片');
      return;
    }
    setImgUris((prev) => [...prev, trimmed]);
    setImgUrlInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      openLoginModal();
      return;
    }
    if (noteType === 0 && imgUris.length === 0) {
      toast.error('图文笔记至少需要上传或添加 1 张图片');
      return;
    }
    if (noteType === 1 && !videoUri.trim()) {
      toast.error('视频笔记需要上传或填入视频地址');
      return;
    }
    if (!title.trim()) {
      toast.error('给笔记起个吸引人的标题吧');
      return;
    }
    publishMutation.mutate();
  };

  const handleAiAssist = async () => {
    const query = aiPrompt.trim() || title.trim() || content.trim();
    if (!query) {
      toast.error('请先输入创作主题或草稿关键词');
      return;
    }
    if (!token) {
      openLoginModal();
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAiDraft('');
    setAiGenerating(true);

    await streamAgentChat(
      { input: `帮我润色并生成小红书风格标题和正文：${query}`, workflow: 'hybrid' },
      {
        onChunk: (chunk) => setAiDraft((prev) => prev + chunk),
        onAgentResult: (res) => {
          if (res.agentName === 'moderation-gate') {
            setAiDraft(res.output);
          }
        },
        onError: (msg) => {
          toast.error(msg);
          setAiGenerating(false);
        },
        onDone: () => setAiGenerating(false),
      },
      controller.signal
    );
  };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-12">
      {/* 左侧主发布表单 */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-3xl border border-neutral-100 bg-white p-6 shadow-xs lg:col-span-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-neutral-900">发布新笔记</h1>
            <p className="mt-0.5 text-xs text-neutral-500">
              图文支持最多 8 张图片，发布后通过 RocketMQ 事务消息同步正文与索引
            </p>
          </div>
          <div className="flex rounded-full bg-neutral-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setNoteType(0)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 rounded-full px-3.5 py-1.5 transition',
                noteType === 0 ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500'
              )}
            >
              <ImagePlus className="h-3.5 w-3.5" /> 图文
            </button>
            <button
              type="button"
              onClick={() => setNoteType(1)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 rounded-full px-3.5 py-1.5 transition',
                noteType === 1 ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500'
              )}
            >
              <Film className="h-3.5 w-3.5" /> 视频
            </button>
          </div>
        </div>

        {/* 媒体上传区 */}
        {noteType === 0 ? (
          <div className="space-y-3">
            <label className="text-xs font-semibold text-neutral-700">
              上传图片（{imgUris.length} / 8）
            </label>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {imgUris.map((uri, idx) => (
                <div
                  key={`${uri}-${idx}`}
                  className="group relative aspect-square overflow-hidden rounded-2xl bg-neutral-100 ring-1 ring-black/5"
                >
                  <img src={uri} alt={`图片 ${idx + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImgUris((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  {idx === 0 && (
                    <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-white">
                      封面
                    </span>
                  )}
                </div>
              ))}

              {imgUris.length < 8 && (
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 text-xs text-neutral-500 transition hover:border-[#ff2442] hover:bg-[#fff1f3]/40 hover:text-[#ff2442]">
                  <Upload className="h-5 w-5" />
                  <span>{uploading ? `${uploadProgress}%` : '选择图片'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploading}
                    onChange={(e) => handleFileUpload(e.target.files)}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  type="url"
                  value={imgUrlInput}
                  onChange={(e) => setImgUrlInput(e.target.value)}
                  placeholder="也可直接粘贴图片 URL 添加..."
                  className="h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50/70 pl-9 pr-3 text-xs outline-none focus:border-[#ff2442] focus:bg-white"
                />
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={addImageByUrl}>
                添加链接
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="text-xs font-semibold text-neutral-700">视频文件或地址</label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-2.5 text-xs font-medium text-neutral-700 transition hover:border-[#ff2442] hover:text-[#ff2442]">
                <Upload className="h-4 w-4" />
                {uploading ? `上传中 ${uploadProgress}%` : '上传本地视频'}
                <input
                  type="file"
                  accept="video/*"
                  disabled={uploading}
                  onChange={(e) => handleFileUpload(e.target.files)}
                  className="hidden"
                />
              </label>
              <input
                type="url"
                value={videoUri}
                onChange={(e) => setVideoUri(e.target.value)}
                placeholder="或粘贴视频 URL（mp4 / mov）"
                className="h-10 flex-1 rounded-xl border border-neutral-200 bg-neutral-50/70 px-3 text-xs outline-none focus:border-[#ff2442] focus:bg-white"
              />
            </div>
            {videoUri && (
              <video
                src={videoUri}
                controls
                className="max-h-64 w-full rounded-2xl bg-black"
              />
            )}
          </div>
        )}

        {/* 标题与正文 */}
        <div className="space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={60}
            placeholder="填写标题会有更多赞哦（最多 60 字）"
            className="w-full border-b border-neutral-200 pb-3 text-lg font-semibold outline-none placeholder:text-neutral-400 focus:border-[#ff2442]"
          />
          <textarea
            rows={7}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="记录此刻的生活灵感、探店感受、参数配方或避坑清单..."
            className="w-full resize-none rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4 text-sm leading-relaxed outline-none transition focus:border-[#ff2442] focus:bg-white"
          />
        </div>

        {/* 话题选择 */}
        <div>
          <div className="mb-2 flex items-center gap-1 text-xs font-semibold text-neutral-700">
            <Hash className="h-3.5 w-3.5 text-[#ff2442]" />
            选择话题标签
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESET_TOPICS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTopicId(t.id)}
                className={cn(
                  'cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition',
                  topicId === t.id
                    ? 'bg-[#ff2442] text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                )}
              >
                # {t.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={() => navigate('/')}>
            取消
          </Button>
          <Button type="submit" size="lg" disabled={publishMutation.isPending}>
            <Send className="h-4 w-4" />
            {publishMutation.isPending ? '发布中...' : '立即发布笔记'}
          </Button>
        </div>
      </form>

      {/* 右侧内置 AI 创作灵感辅助 */}
      <aside className="flex flex-col rounded-3xl border border-[#ff2442]/15 bg-gradient-to-b from-[#fff7f8] to-white p-6 lg:col-span-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff2442] text-white shadow-xs">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-neutral-900">AI 创作润色助手</h2>
            <p className="text-[11px] text-neutral-500">
              实时调用 Agent 流式生成爆款标题与正文结构
            </p>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="例如：周末西湖边发现一家复古胶片咖啡馆..."
            className="h-10 flex-1 rounded-xl border border-neutral-200 bg-white px-3 text-xs outline-none focus:border-[#ff2442]"
          />
          <Button
            type="button"
            size="md"
            disabled={aiGenerating}
            onClick={handleAiAssist}
            className="shrink-0 rounded-xl"
          >
            {aiGenerating ? '生成中...' : '生成灵感'}
          </Button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto rounded-2xl border border-neutral-100 bg-white p-4">
          {aiDraft ? (
            <div className="markdown-body">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{aiDraft}</ReactMarkdown>
            </div>
          ) : (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-center text-xs text-neutral-400">
              <Sparkles className="mb-2 h-6 w-6 text-[#ff2442]/40" />
              <p>输入一句你的想法，或先写个草稿标题</p>
              <p className="mt-1">AI 会先做内容理解与合规审核，再逐字输出创作建议</p>
            </div>
          )}
        </div>

        {aiDraft && !aiGenerating && (
          <div className="mt-3 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setContent((prev) => (prev ? `${prev}\n\n${aiDraft}` : aiDraft));
                toast.success('已将 AI 建议填入正文');
              }}
            >
              一键填入正文
            </Button>
          </div>
        )}
      </aside>
    </div>
  );
}
