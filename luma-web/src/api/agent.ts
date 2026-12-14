import { postJson } from '@/lib/http';
import { useSettingsStore } from '@/store/useSettingsStore';
import { mockAgentChat, mockSearchSummary } from '@/mock/mockEngine';
import type {
  AgentChatReq,
  AgentChatRsp,
  SearchSummaryReq,
  SearchSummaryRsp,
} from '@/types/api';

const isMock = () => useSettingsStore.getState().useMock;

export const agentApi = {
  chat: (req: AgentChatReq) =>
    isMock() ? mockAgentChat(req) : postJson<AgentChatRsp>('/agent/agent/chat', req),

  searchSummary: (req: SearchSummaryReq) =>
    isMock()
      ? mockSearchSummary(req)
      : postJson<SearchSummaryRsp>('/agent/agent/search/summary', req),
};
