export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  errorCode?: string;
  data: T;
}

export interface PageResponse<T> extends ApiResponse<T[]> {
  pageNo: number;
  totalCount: number;
  pageSize: number;
  totalPage: number;
}

// ==================== Auth ====================
export interface UserLoginReq {
  phone: string;
  code?: string;
  password?: string;
  /** 1=手机号验证码, 2=账号密码 */
  type: 1 | 2;
}

export interface SendVerificationCodeReq {
  phone: string;
}

export interface UpdatePasswordReq {
  newPassword: string;
}

// ==================== User ====================
export interface FindUserProfileReq {
  userId?: string;
}

export interface FindUserProfileRsp {
  userId: string;
  avatar: string;
  nickname: string;
  lumaId: string;
  sex?: number;
  age?: number;
  introduction?: string;
  followingTotal: string;
  fansTotal: string;
  likeAndCollectTotal: string;
  noteTotal: string;
  likeTotal: string;
  collectTotal: string;
}

export interface UpdateUserInfoPayload {
  userId: string;
  nickname?: string;
  lumaId?: string;
  sex?: number;
  birthday?: string;
  introduction?: string;
  avatar?: File | null;
  backgroundImg?: File | null;
}

// ==================== Recommend & Search ====================
export interface RecommendNoteReq {
  pageNo: number;
  /** 0=综合, 1=热度, 2=关注, 3=话题 */
  type?: 0 | 1 | 2 | 3;
}

export interface RecommendNoteItem {
  noteId: string;
  cover: string;
  title: string;
  avatar: string;
  nickname: string;
  updateTime: string;
  likeTotal: string;
  collectTotal: string;
  commentTotal: string;
  source?: 'trending' | 'following' | 'topic' | 'cf' | string;
}

export interface SearchNoteReq {
  keyword: string;
  pageNo: number;
  /** null=综合, 0=图文, 1=视频 */
  type?: 0 | 1 | null;
  /** null=不限, 0=最新, 1=最多点赞, 2=最多评论, 3=最多收藏 */
  sort?: 0 | 1 | 2 | 3 | null;
  /** null=不限, 0=一天内, 1=一周内, 2=半年内 */
  publishTimeRange?: 0 | 1 | 2 | null;
}

export interface SearchNoteItem {
  noteId: string;
  cover: string;
  title: string;
  highlightTitle?: string;
  avatar: string;
  nickname: string;
  updateTime: string;
  commentTotal: string;
  collectTotal: string;
  likeTotal: string;
}

export interface SearchUserReq {
  keyword: string;
  pageNo: number;
}

export interface SearchUserItem {
  userId: string;
  nickname: string;
  highlightNickname?: string;
  avatar: string;
  lumaId: string;
  noteTotal: number;
  fansTotal: string;
}

export interface TrendingNoteReq {
  pageNo: number;
  type?: 0 | 1 | null;
  publishTimeRange?: 0 | 1 | 2 | null;
}

// ==================== Note ====================
export interface PublishNoteReq {
  /** 0=图文, 1=视频 */
  type: 0 | 1;
  imgUris?: string[];
  videoUri?: string;
  title?: string;
  content?: string;
  topicId?: string;
}

export interface UpdateNoteReq extends PublishNoteReq {
  id: string;
}

export interface NoteDetail {
  id: string;
  type: 0 | 1;
  title: string;
  content?: string;
  imgUris?: string[];
  topicId?: string;
  topicName?: string;
  creatorId: string;
  creatorName: string;
  avatar: string;
  videoUri?: string;
  updateTime: string;
  /** 0=公开, 1=仅自己可见 */
  visible: number;
  isLiked?: number;
  isCollected?: number;
  isTop?: boolean;
  likeTotal?: number;
  collectTotal?: number;
  commentTotal?: number;
}

export interface NoteIsLikedAndCollected {
  noteId: string;
  isLiked: boolean;
  isCollected: boolean;
}

export interface NoteListItem {
  noteId: string;
  type: number;
  cover: string;
  videoUri?: string;
  title: string;
  creatorId: string;
  nickname: string;
  avatar: string;
  likeTotal: string;
  isLiked?: boolean;
  isTop?: boolean;
  visible?: number;
}

export interface FindPublishedNoteListReq {
  userId: string;
  cursor?: string | null;
}

export interface FindPublishedNoteListRsp {
  notes: NoteListItem[];
  nextCursor?: string | null;
}

// ==================== Comment ====================
export interface CommentItem {
  commentId: string;
  userId: string;
  avatar: string;
  nickname: string;
  content: string;
  imageUrl?: string;
  createTime: string;
  likeTotal: string | number;
  childCommentTotal?: string | number;
  firstReplyComment?: CommentItem;
  heat?: number;
  isLiked?: boolean;
}

export interface ChildCommentItem {
  commentId: string;
  userId: string;
  avatar: string;
  nickname: string;
  content: string;
  imageUrl?: string;
  createTime: string;
  likeTotal: string | number;
  replyUserName?: string;
  replyUserId?: string;
  isLiked?: boolean;
}

export interface PublishCommentReq {
  noteId: string;
  content?: string;
  imageUrl?: string;
  replyCommentId?: string;
}

// ==================== Relation ====================
export interface FollowingUserItem {
  userId: string;
  avatar: string;
  nickname: string;
  introduction?: string;
}

export interface FansUserItem {
  userId: string;
  avatar: string;
  nickname: string;
  fansTotal: string | number;
  noteTotal: string | number;
}

// ==================== AI Agent ====================
export type AgentWorkflow = 'hybrid' | 'sequential' | 'parallel' | 'conditional';

export interface AgentChatReq {
  input: string;
  workflow?: AgentWorkflow;
  sessionId?: string;
}

export interface AgentOutput {
  agentName: string;
  output: string;
  success: boolean;
  errorMessage?: string;
}

export interface AgentChatRsp {
  sessionId: string;
  agentOutputs: AgentOutput[];
  finalResult: string;
}

export interface SearchSummaryReq {
  keyword: string;
  type?: 0 | 1 | null;
}

export interface SearchSummaryNoteItem {
  noteId: string;
  title: string;
  cover: string;
  nickname: string;
  avatar: string;
  likeTotal: number;
  collectTotal: number;
  commentTotal: number;
  topic?: string;
  createTime?: string;
}

export interface SearchSummaryRsp {
  summary: string;
  notes: SearchSummaryNoteItem[];
  relatedTopics: string[];
}

export interface TopicOption {
  id: string;
  name: string;
}
