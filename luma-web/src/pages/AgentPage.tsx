import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  User,
  Workflow,
} from 'lucide-react';
import { toast } from 'sonner';
import { agentApi } from '@/api/agent';
import { streamAgentChat } from '@/lib/sse';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { cn } from '@/lib/utils';
import type { AgentOutput, AgentWorkflow } from '@/types/api';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  agentSteps?: AgentOutput[];
  streaming?: boolean;
  blocked?: boolean;
}

const WORKFLOWS: { value: AgentWorkflow; label: string; desc: string }[] = [
  { value: 'hybrid', label: 'Hybrid（推荐）', desc: '审核门禁保护 + 创作助手' },
  { value: 'sequential', label: 'Sequential', desc: '顺序执行理解 → 审核 → 创作' },
  { value: 'parallel', label: 'Parallel', desc: '理解与审核并行，降低首字延迟' },
  { value: 'conditional', label: 'Conditional', desc: '按审核结果条件分支执行' },
];

const QUICK_PROMPTS = [
  '帮我写一篇「秋季杭州梧桐街区手冲咖啡探店」小红书笔记，包含3个高点击标题和正文结构',
  '把「60平米租房客厅改造」整理成省钱清单和避坑指南',
  '帮我优化一段关于富士 NC 胶片直出参数的摄影分享文案',
  '【测试审核门禁】这是一条包含违禁测试词的输入，验证 moderation-gate 拦截效果',
];

function AgentStepTrace({ steps }: { steps: AgentOutput[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!steps || steps.length === 0) return null;

  return (
    <div className="mb-3 overflow-hidden rounded-xl border border-neutral-200/80 bg-neutral-50/80">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100/70"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <Workflow className="h-3.5 w-3.5 text-[#ff2442]" />
          <span>多 Agent 编排轨迹（{steps.length} 步）</span>
          {steps.map((s, idx) => (
            <span
              key={`${s.agentName}-${idx}`}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px]',
                s.agentName === 'moderation-gate'
                  ? 'bg-red-100 text-red-700'
                  : s.success
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-700'
              )}
            >
              {s.agentName === 'moderation-gate' ? (
                <ShieldAlert className="h-2.5 w-2.5" />
              ) : (
                <CheckCircle2 className="h-2.5 w-2.5" />
              )}
              {s.agentName}
            </span>
          ))}
        </div>
        {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-neutral-200/70 p-3">
          {steps.map((s, idx) => (
            <div key={`${s.agentName}-${idx}`} className="rounded-lg bg-white p-2.5 text-xs">
              <div className="font-semibold text-neutral-800">{s.agentName}</div>
              <pre className="mt-1 whitespace-pre-wrap break-all font-mono text-[11px] text-neutral-600">
                {s.output || s.errorMessage}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AgentPage() {
  const token = useAuthStore((s) => s.token);
  const openLoginModal = useUiStore((s) => s.openLoginModal);

  const [sessionId, setSessionId] = useState<string>(() => crypto.randomUUID());
  const [workflow, setWorkflow] = useState<AgentWorkflow>('hybrid');
  const [useStream, setUseStream] = useState(true);
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [busy, setBusy] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    setTimeout(() => scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 30);
  };

  const resetSession = () => {
    abortRef.current?.abort();
    setBusy(false);
    setTurns([]);
    setSessionId(crypto.randomUUID());
    toast.success('已创建全新多轮对话会话');
  };

  const stopGenerating = () => {
    abortRef.current?.abort();
    setBusy(false);
    setTurns((prev) =>
      prev.map((t) => (t.streaming ? { ...t, streaming: false } : t))
    );
  };

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || busy) return;
    if (!token) {
      openLoginModal();
      return;
    }

    setInput('');
    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: query,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const assistantTurn: ChatTurn = {
      id: assistantId,
      role: 'assistant',
      content: '',
      agentSteps: [],
      streaming: true,
    };

    setTurns((prev) => [...prev, userTurn, assistantTurn]);
    setBusy(true);
    scrollToBottom();

    if (!useStream) {
      try {
        const res = await agentApi.chat({ input: query, workflow, sessionId });
        if (res.sessionId) setSessionId(res.sessionId);
        const blocked = res.agentOutputs.some((o) => o.agentName === 'moderation-gate');
        setTurns((prev) =>
          prev.map((t) =>
            t.id === assistantId
              ? {
                  ...t,
                  content: res.finalResult,
                  agentSteps: res.agentOutputs,
                  streaming: false,
                  blocked,
                }
              : t
          )
        );
      } catch (err) {
        toast.error((err as Error).message || 'Agent 请求失败');
        setTurns((prev) =>
          prev.map((t) =>
            t.id === assistantId
              ? { ...t, content: `请求失败：${(err as Error).message}`, streaming: false }
              : t
          )
        );
      } finally {
        setBusy(false);
        scrollToBottom();
      }
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    await streamAgentChat(
      { input: query, workflow, sessionId },
      {
        onAgentResult: (step) => {
          setTurns((prev) =>
            prev.map((t) => {
              if (t.id !== assistantId) return t;
              const nextSteps = [...(t.agentSteps ?? []), step];
              const isGate = step.agentName === 'moderation-gate';
              return {
                ...t,
                agentSteps: nextSteps,
                blocked: t.blocked || isGate,
                content: isGate ? step.output : t.content,
              };
            })
          );
          scrollToBottom();
        },
        onChunk: (chunk) => {
          setTurns((prev) =>
            prev.map((t) =>
              t.id === assistantId ? { ...t, content: t.content + chunk } : t
            )
          );
          scrollToBottom();
        },
        onError: (msg) => {
          toast.error(msg);
          setTurns((prev) =>
            prev.map((t) =>
              t.id === assistantId
                ? { ...t, content: t.content || `执行中断：${msg}`, streaming: false }
                : t
            )
          );
          setBusy(false);
        },
        onDone: () => {
          setTurns((prev) =>
            prev.map((t) => (t.id === assistantId ? { ...t, streaming: false } : t))
          );
          setBusy(false);
        },
      },
      controller.signal
    );
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-7.5rem)] max-w-5xl flex-col overflow-hidden rounded-3xl border border-neutral-100 bg-white shadow-xs">
      {/* 顶部控制栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff2442] to-orange-500 text-white shadow-xs">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-neutral-900">Luma AI 多 Agent 创作工作台</h1>
            <p className="text-[11px] text-neutral-400">
              Spring AI 编排 · RedisChatMemory 多轮记忆 · Session: {sessionId.slice(0, 8)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-neutral-100 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setUseStream(true)}
              className={cn(
                'cursor-pointer rounded-full px-3 py-1 font-medium transition',
                useStream ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500'
              )}
            >
              SSE 流式
            </button>
            <button
              type="button"
              onClick={() => setUseStream(false)}
              className={cn(
                'cursor-pointer rounded-full px-3 py-1 font-medium transition',
                !useStream ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500'
              )}
            >
              同步多工作流
            </button>
          </div>

          <select
            value={workflow}
            onChange={(e) => setWorkflow(e.target.value as AgentWorkflow)}
            className="h-8 cursor-pointer rounded-full border border-neutral-200 bg-white px-3 text-xs text-neutral-700 outline-none"
          >
            {WORKFLOWS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>

          <Button variant="outline" size="sm" onClick={resetSession}>
            <Plus className="h-3.5 w-3.5" /> 新会话
          </Button>
        </div>
      </div>

      {/* 对话消息区 */}
      <div className="flex-1 overflow-y-auto px-5 py-5">
        {turns.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fff1f3] text-[#ff2442]">
              <Bot className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-neutral-900">今天想创作什么主题的笔记？</h2>
            <p className="mt-1 max-w-md text-xs text-neutral-500">
              请求会依次经过 <strong>ContentUnderstandingAgent</strong>（内容理解）→{' '}
              <strong>ContentModerationAgent</strong>（合规审核门禁）→{' '}
              <strong>CreativeAssistantAgent</strong>（流式创作）
            </p>

            <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendMessage(p)}
                  className="cursor-pointer rounded-2xl border border-neutral-200/80 bg-neutral-50/60 p-3.5 text-left text-xs leading-relaxed text-neutral-700 transition hover:border-[#ff2442]/40 hover:bg-[#fff7f8]"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={cn(
                  'flex gap-3',
                  turn.role === 'user' ? 'justify-end' : 'justify-start'
                )}
              >
                {turn.role === 'assistant' && (
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#ff2442] text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={cn(
                    'max-w-[85%] rounded-2xl px-4 py-3',
                    turn.role === 'user'
                      ? 'bg-neutral-900 text-sm text-white'
                      : turn.blocked
                        ? 'border border-red-200 bg-red-50/70 text-neutral-800'
                        : 'border border-neutral-100 bg-white text-neutral-800 shadow-xs'
                  )}
                >
                  {turn.role === 'assistant' && turn.agentSteps && (
                    <AgentStepTrace steps={turn.agentSteps} />
                  )}

                  {turn.role === 'user' ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{turn.content}</p>
                  ) : turn.content ? (
                    <div className="markdown-body">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{turn.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <span className="text-xs text-neutral-400">多 Agent 正在思考与审核中...</span>
                  )}

                  {turn.streaming && (
                    <span className="mt-1 inline-block h-4 w-1.5 animate-pulse rounded-full bg-[#ff2442]" />
                  )}
                </div>

                {turn.role === 'user' && (
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-neutral-700">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}
            <div ref={scrollEndRef} />
          </div>
        )}
      </div>

      {/* 底部输入框 */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="border-t border-neutral-100 bg-neutral-50/60 p-4"
      >
        <div className="flex items-end gap-2.5">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="输入你的笔记灵感、标题需求或润色草稿（Enter 发送，Shift+Enter 换行）..."
            className="flex-1 resize-none rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-[#ff2442]"
          />
          {busy ? (
            <Button type="button" variant="danger" size="lg" onClick={stopGenerating}>
              <Square className="h-3.5 w-3.5 fill-current" /> 停止
            </Button>
          ) : (
            <Button type="submit" size="lg" disabled={!input.trim()}>
              <Send className="h-4 w-4" /> 发送
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
