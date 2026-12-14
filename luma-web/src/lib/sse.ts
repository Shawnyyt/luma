import { API_BASE_URL } from '@/lib/http';
import { useAuthStore } from '@/store/useAuthStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useUiStore } from '@/store/useUiStore';
import { mockStreamAgentChat } from '@/mock/mockEngine';
import type { AgentChatReq, AgentOutput } from '@/types/api';

export interface AgentStreamCallbacks {
  onAgentResult?: (result: AgentOutput) => void;
  onChunk?: (chunk: string) => void;
  onDone?: () => void;
  onError?: (errorMessage: string) => void;
}

/**
 * 基于 fetch + ReadableStream 解析后端 POST /agent/agent/chat/stream SSE 事件流
 * 支持携带 Authorization: Bearer Token 及 AbortController 中断
 */
export async function streamAgentChat(
  req: AgentChatReq,
  callbacks: AgentStreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  if (useSettingsStore.getState().useMock) {
    return mockStreamAgentChat(req, callbacks, signal);
  }

  const token = useAuthStore.getState().token;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}/agent/agent/chat/stream`, {
    method: 'POST',
    headers,
    body: JSON.stringify(req),
    signal,
  });

  if (response.status === 401) {
    useAuthStore.getState().logoutLocal();
    useUiStore.getState().openLoginModal();
    callbacks.onError?.('请先登录后再使用 AI 创作助手');
    return;
  }

  if (!response.ok || !response.body) {
    callbacks.onError?.(`流式请求失败 (${response.status})`);
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const dispatchEvent = (rawBlock: string) => {
    const lines = rawBlock.split(/\r?\n/);
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    const payload = dataLines.join('\n');
    if (!payload && eventName === 'message') return;

    if (eventName === 'agent-result') {
      try {
        const parsed = JSON.parse(payload) as AgentOutput;
        callbacks.onAgentResult?.(parsed);
      } catch {
        callbacks.onAgentResult?.({
          agentName: 'agent',
          success: true,
          output: payload,
        });
      }
    } else if (eventName === 'chunk') {
      callbacks.onChunk?.(payload);
    } else if (eventName === 'done' || payload === '[DONE]') {
      callbacks.onDone?.();
    } else if (eventName === 'error') {
      callbacks.onError?.(payload || 'AI 执行异常');
    } else {
      callbacks.onChunk?.(payload);
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? '';

      for (const block of blocks) {
        if (block.trim()) {
          dispatchEvent(block);
        }
      }
    }
    if (buffer.trim()) {
      dispatchEvent(buffer);
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      return;
    }
    callbacks.onError?.((err as Error).message || 'SSE 连接中断');
  }
}
