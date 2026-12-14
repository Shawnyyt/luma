import type {
  AgentChatReq,
  AgentChatRsp,
  AgentOutput,
  ChildCommentItem,
  CommentItem,
  FansUserItem,
  FindPublishedNoteListReq,
  FindPublishedNoteListRsp,
  FindUserProfileRsp,
  FollowingUserItem,
  NoteDetail,
  NoteIsLikedAndCollected,
  NoteListItem,
  PageResponse,
  PublishCommentReq,
  PublishNoteReq,
  RecommendNoteItem,
  RecommendNoteReq,
  SearchNoteItem,
  SearchNoteReq,
  SearchSummaryReq,
  SearchSummaryRsp,
  SearchUserItem,
  SearchUserReq,
  TrendingNoteReq,
  UpdateNoteReq,
  UpdateUserInfoPayload,
  UserLoginReq,
} from '@/types/api';
import type { AgentStreamCallbacks } from '@/lib/sse';
import { PRESET_TOPICS } from '@/lib/utils';

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

// 使用稳定的 SVG 数据 URI 头像与精选摄影图，保障离线与在线均可美观呈现
function makeAvatar(label: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="48" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-size="36" font-weight="600" font-family="sans-serif">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

interface MockNoteRecord {
  id: string;
  type: 0 | 1;
  title: string;
  content: string;
  imgUris: string[];
  videoUri?: string;
  topicId: string;
  topicName: string;
  creatorId: string;
  creatorName: string;
  avatar: string;
  updateTime: string;
  visible: number;
  isTop: boolean;
  likeTotal: number;
  collectTotal: number;
  commentTotal: number;
  source: 'trending' | 'following' | 'topic' | 'cf';
}

interface MockUserRecord extends FindUserProfileRsp {
  password?: string;
  phone: string;
}

const mockUsers: Map<string, MockUserRecord> = new Map([
  [
    '10001',
    {
      userId: '10001',
      phone: '13800138000',
      password: 'password123',
      avatar: makeAvatar('秋', '#ff2442'),
      nickname: 'Luma 创作者',
      lumaId: 'luma_qiushui',
      sex: 1,
      age: 26,
      introduction: '记录城市漫步、手冲咖啡与极简居家灵感，让平凡日常发光。',
      followingTotal: '3',
      fansTotal: '1286',
      likeAndCollectTotal: '1.8万',
      noteTotal: '4',
      likeTotal: '1.2万',
      collectTotal: '6042',
    },
  ],
  [
    '10002',
    {
      userId: '10002',
      phone: '13900139001',
      avatar: makeAvatar('林', '#f97316'),
      nickname: '林间慢煮咖啡',
      lumaId: 'luma_lincoffee',
      sex: 0,
      age: 28,
      introduction: 'SCA 咖啡师｜每周打卡一座城市的社区独立咖啡馆 ☕️',
      followingTotal: '46',
      fansTotal: '2.4万',
      likeAndCollectTotal: '12.6万',
      noteTotal: '86',
      likeTotal: '8.3万',
      collectTotal: '4.3万',
    },
  ],
  [
    '10003',
    {
      userId: '10003',
      phone: '13900139002',
      avatar: makeAvatar('屿', '#0ea5e9'),
      nickname: '岛屿光影日记',
      lumaId: 'luma_islandfilm',
      sex: 0,
      age: 25,
      introduction: '富士直出配方分享 / 城市建筑与黄昏街拍 📷',
      followingTotal: '19',
      fansTotal: '9820',
      likeAndCollectTotal: '6.1万',
      noteTotal: '54',
      likeTotal: '4.2万',
      collectTotal: '1.9万',
    },
  ],
  [
    '10004',
    {
      userId: '10004',
      phone: '13900139003',
      avatar: makeAvatar('禾', '#10b981'),
      nickname: '禾木居家研究所',
      lumaId: 'luma_hemulife',
      sex: 1,
      age: 30,
      introduction: '60㎡ 原木风改造｜租房也能装出松弛感小家 🌿',
      followingTotal: '64',
      fansTotal: '3.1万',
      likeAndCollectTotal: '19.5万',
      noteTotal: '112',
      likeTotal: '11.2万',
      collectTotal: '8.3万',
    },
  ],
]);

let mockCurrentUserId = '10001';

const likedNoteIds = new Set<string>(['1800000000000000001', '1800000000000000004']);
const collectedNoteIds = new Set<string>(['1800000000000000002']);
const followingUserIds = new Set<string>(['10002', '10003', '10004']);
const likedCommentIds = new Set<string>(['20001']);

const mockNotes: MockNoteRecord[] = [
  {
    id: '1800000000000000001',
    type: 0,
    title: '杭州深秋 Citywalk｜藏在梧桐巷子里的 4 家宝藏手冲咖啡馆',
    content:
      '趁着周末阳光正好，从南山路一路散步到五柳巷，梧桐叶刚好落了半条街。\n\n整理了 4 家亲测豆子极稳、窗景又出片的社区小店：\n1. 巷口烘豆所：推荐埃塞水洗，柑橘尾韵非常干净；\n2. 河畔白屋：临河二楼靠窗位下午三点光影绝美；\n3. 拾贰号院：自带小院子，可带宠物，肉桂卷必点；\n4. 晚风书屋咖啡：安静适合带电脑办公。\n\n建议 14:00 出发，沿着河边慢慢走，刚好赶上落日蓝调时刻。',
    imgUris: [
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=900&q=80',
    ],
    topicId: '2',
    topicName: '咖啡探店',
    creatorId: '10002',
    creatorName: '林间慢煮咖啡',
    avatar: makeAvatar('林', '#f97316'),
    updateTime: '2026-12-11 16:40:00',
    visible: 0,
    isTop: true,
    likeTotal: 1842,
    collectTotal: 963,
    commentTotal: 86,
    source: 'following',
  },
  {
    id: '1800000000000000002',
    type: 0,
    title: '60㎡ 小户型客厅改造｜把书桌搬到窗边后，幸福感直接拉满',
    content:
      '之前客厅一直被大沙发占满，回家除了刷手机什么也不想干。\n\n上个月狠心把 3 米长沙发换成了 1.8 米模块布艺沙发，把原本闲置的阳台边腾出来放了一张 1.6 米白橡木长桌。\n\n改造清单：\n- 桌面：实木直拼板 + 极简理线槽\n- 灯光：2700K 暖光落地灯 + 屏幕挂灯\n- 绿植：一盆龟背竹 + 散尾葵，空间瞬间透气\n\n现在每天晚上泡杯热茶在窗边写代码、看书，完全不想出门了。',
    imgUris: [
      'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80',
    ],
    topicId: '3',
    topicName: '居家好物',
    creatorId: '10004',
    creatorName: '禾木居家研究所',
    avatar: makeAvatar('禾', '#10b981'),
    updateTime: '2026-12-10 20:15:00',
    visible: 0,
    isTop: false,
    likeTotal: 3420,
    collectTotal: 2890,
    commentTotal: 142,
    source: 'trending',
  },
  {
    id: '1800000000000000003',
    type: 0,
    title: '阴天海边也能拍出电影感！分享我的富士 NC 胶片直出参数',
    content:
      '很多人觉得阴天不适合拍照，其实阴天的柔光特别适合拍海面低饱和色调。\n\n直接抄作业参数：\n- 胶片模拟：Classic Negative (NC)\n- 白平衡：日光 R+2 B-4\n- 高光 -1 / 阴影 +1\n- 色彩 -1 / 颗粒弱小\n- 曝光补偿：+0.3EV\n\n构图上多留天空和海平面三分之一比例，人物往画面边缘靠，氛围感自然就出来了。',
    imgUris: [
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=900&q=80',
    ],
    topicId: '4',
    topicName: '摄影构图',
    creatorId: '10003',
    creatorName: '岛屿光影日记',
    avatar: makeAvatar('屿', '#0ea5e9'),
    updateTime: '2026-12-09 18:22:00',
    visible: 0,
    isTop: false,
    likeTotal: 2650,
    collectTotal: 1920,
    commentTotal: 74,
    source: 'topic',
  },
  {
    id: '1800000000000000004',
    type: 0,
    title: '程序员的极简桌面搭配 2026 版｜高效开发与松弛感并存',
    content:
      '折腾桌面三年，最终回归了“少即是多”的原则。\n\n核心配置：\n- 4K 27寸外接屏 + 悬臂支架，释放桌面底部空间\n- 矮轴静音机械键盘，深夜敲代码也不扰民\n- 桌面只有显示器、键盘、鼠标、一杯手冲和一本便签\n\n所有线材通过桌下理线架隐藏，视觉干净了，写代码思路也清晰很多！',
    imgUris: [
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80',
    ],
    topicId: '7',
    topicName: '效率工具',
    creatorId: '10001',
    creatorName: 'Luma 创作者',
    avatar: makeAvatar('秋', '#ff2442'),
    updateTime: '2026-12-12 09:30:00',
    visible: 0,
    isTop: true,
    likeTotal: 928,
    collectTotal: 540,
    commentTotal: 45,
    source: 'trending',
  },
  {
    id: '1800000000000000005',
    type: 0,
    title: '周末逃离城市计划｜离市区 1 小时车程的森林溪边露营地',
    content:
      '带上一套轻量天幕、卡式炉和手磨咖啡，就能在山谷里发呆一整天。\n\n实用贴士：\n- 营地可直接开车进草坪，免去搬运烦恼；\n- 傍晚山里降温快，务必多带一件抓绒外套；\n- 无痕露营，离开时记得把垃圾全部带走！',
    imgUris: [
      'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=900&q=80',
    ],
    topicId: '6',
    topicName: '周末露营',
    creatorId: '10003',
    creatorName: '岛屿光影日记',
    avatar: makeAvatar('屿', '#0ea5e9'),
    updateTime: '2026-12-08 14:10:00',
    visible: 0,
    isTop: false,
    likeTotal: 1530,
    collectTotal: 1120,
    commentTotal: 61,
    source: 'topic',
  },
  {
    id: '1800000000000000006',
    type: 0,
    title: '零失败法式吐司早餐｜10 分钟搞定外酥里嫩的周末早午餐',
    content:
      '厚切吐司吸满蛋奶液，黄油小火慢煎到两面焦糖金黄，再淋一勺枫糖浆和新鲜无花果。\n\n配方（2人份）：\n- 厚切吐司 2 片\n- 鸡蛋 2 颗 + 牛奶 120ml + 细砂糖 12g + 少许香草精\n- 浸泡 3 分钟即可下锅，煎至边缘微焦最香！',
    imgUris: [
      'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=900&q=80',
    ],
    topicId: '8',
    topicName: '手作烘焙',
    creatorId: '10001',
    creatorName: 'Luma 创作者',
    avatar: makeAvatar('秋', '#ff2442'),
    updateTime: '2026-12-07 10:05:00',
    visible: 0,
    isTop: false,
    likeTotal: 2180,
    collectTotal: 1740,
    commentTotal: 93,
    source: 'trending',
  },
  {
    id: '1800000000000000007',
    type: 0,
    title: '秋冬极简穿搭公式｜燕麦色大衣 + 深灰羊绒衫的高级松弛感',
    content:
      '全身不超过 3 个颜色，版型稍微留一点余量，冬天也能穿得轻盈利落。\n\n配色思路：\n- 外套：燕麦驼双面呢\n- 内搭：烟灰半高领针织\n- 裤装：炭黑直筒羊毛西裤\n- 配件：棕色皮质托特包做暖色呼应',
    imgUris: [
      'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80',
    ],
    topicId: '5',
    topicName: '极简穿搭',
    creatorId: '10004',
    creatorName: '禾木居家研究所',
    avatar: makeAvatar('禾', '#10b981'),
    updateTime: '2026-12-06 19:45:00',
    visible: 0,
    isTop: false,
    likeTotal: 1390,
    collectTotal: 890,
    commentTotal: 52,
    source: 'following',
  },
  {
    id: '1800000000000000008',
    type: 0,
    title: '雨后老城区慢逛记录｜老砖墙与红灯笼交织的烟火气',
    content:
      '下过小雨的石板路自带反光滤镜，沿着城墙根慢慢走，随手一拍都是故事感。\n\n推荐路线：鼓楼 → 十五奎巷 → 晓霞弄 → 太庙广场，全程 3 公里边走边吃刚刚好。',
    imgUris: [
      'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=900&q=80',
    ],
    topicId: '1',
    topicName: '城市漫步',
    creatorId: '10001',
    creatorName: 'Luma 创作者',
    avatar: makeAvatar('秋', '#ff2442'),
    updateTime: '2026-12-05 21:00:00',
    visible: 0,
    isTop: false,
    likeTotal: 785,
    collectTotal: 412,
    commentTotal: 29,
    source: 'topic',
  },
];

interface MockCommentStore {
  comment: CommentItem;
  noteId: string;
  children: ChildCommentItem[];
}

const mockComments: MockCommentStore[] = [
  {
    noteId: '1800000000000000001',
    comment: {
      commentId: '20001',
      userId: '10003',
      avatar: makeAvatar('屿', '#0ea5e9'),
      nickname: '岛屿光影日记',
      content: '河畔白屋那家二楼真的太出片了！上周去正好赶上四点钟斜射光，拿铁拉花也很稳。',
      createTime: '2026-12-11 17:12:00',
      likeTotal: 42,
      childCommentTotal: 2,
      heat: 95.5,
      isLiked: true,
    },
    children: [
      {
        commentId: '200011',
        userId: '10002',
        avatar: makeAvatar('林', '#f97316'),
        nickname: '林间慢煮咖啡',
        content: '对对！那扇木框窗户真的百拍不厌，下次试试他家的手冲哥伦比亚~',
        createTime: '2026-12-11 17:20:00',
        likeTotal: 15,
        replyUserId: '10003',
        replyUserName: '岛屿光影日记',
      },
      {
        commentId: '200012',
        userId: '10004',
        avatar: makeAvatar('禾', '#10b981'),
        nickname: '禾木居家研究所',
        content: '已收藏，这周六就按这条路线走一遍！',
        createTime: '2026-12-11 18:05:00',
        likeTotal: 8,
      },
    ],
  },
  {
    noteId: '1800000000000000001',
    comment: {
      commentId: '20002',
      userId: '10001',
      avatar: makeAvatar('秋', '#ff2442'),
      nickname: 'Luma 创作者',
      content: '请问拾贰号院周末需要提前预约吗？怕下午去没有院子位置。',
      createTime: '2026-12-11 19:03:00',
      likeTotal: 11,
      childCommentTotal: 1,
      heat: 40.2,
    },
    children: [
      {
        commentId: '200021',
        userId: '10002',
        avatar: makeAvatar('林', '#f97316'),
        nickname: '林间慢煮咖啡',
        content: '不用预约，但建议两点前到，三点后院子里人会多起来。',
        createTime: '2026-12-11 19:18:00',
        likeTotal: 6,
        replyUserId: '10001',
        replyUserName: '秋水Luma',
      },
    ],
  },
  {
    noteId: '1800000000000000002',
    comment: {
      commentId: '20003',
      userId: '10002',
      avatar: makeAvatar('林', '#f97316'),
      nickname: '林间慢煮咖啡',
      content: '白橡木长桌太治愈了！求问桌面理线槽是怎么固定在实木板底下的？',
      createTime: '2026-12-10 21:10:00',
      likeTotal: 27,
      childCommentTotal: 0,
      heat: 68.0,
    },
    children: [],
  },
];

function toRecommendItem(n: MockNoteRecord): RecommendNoteItem {
  return {
    noteId: n.id,
    cover: n.imgUris[0] || '',
    title: n.title,
    avatar: n.avatar,
    nickname: n.creatorName,
    updateTime: n.updateTime,
    likeTotal: String(n.likeTotal),
    collectTotal: String(n.collectTotal),
    commentTotal: String(n.commentTotal),
    source: n.source,
  };
}

function toSearchItem(n: MockNoteRecord, keyword?: string): SearchNoteItem {
  let highlightTitle = n.title;
  if (keyword && keyword.trim()) {
    const escaped = keyword.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    highlightTitle = n.title.replace(new RegExp(escaped, 'gi'), (m) => `<em>${m}</em>`);
  }
  return {
    noteId: n.id,
    cover: n.imgUris[0] || '',
    title: n.title,
    highlightTitle,
    avatar: n.avatar,
    nickname: n.creatorName,
    updateTime: n.updateTime,
    likeTotal: String(n.likeTotal),
    collectTotal: String(n.collectTotal),
    commentTotal: String(n.commentTotal),
  };
}

function buildPage<T>(list: T[], pageNo: number, pageSize = 10): PageResponse<T> {
  const start = (pageNo - 1) * pageSize;
  const slice = list.slice(start, start + pageSize);
  const totalCount = list.length;
  return {
    success: true,
    data: slice,
    pageNo,
    pageSize,
    totalCount,
    totalPage: Math.ceil(totalCount / pageSize),
  };
}

// ==================== Auth & User Mock ====================
export async function mockSendVerificationCode(_phone: string): Promise<void> {
  await delay(250);
}

export async function mockLogin(req: UserLoginReq): Promise<string> {
  await delay(300);
  if (req.type === 1 && (!req.code || req.code.length < 4)) {
    throw new Error('请输入 6 位短信验证码（Mock 模式任意 6 位数字即可，如 123456）');
  }
  if (req.type === 2 && !req.password) {
    throw new Error('请输入密码');
  }
  const existing = Array.from(mockUsers.values()).find((u) => u.phone === req.phone);
  if (existing) {
    mockCurrentUserId = existing.userId;
  } else {
    mockCurrentUserId = '10001';
  }
  return `mock-satoken-${mockCurrentUserId}-${Date.now()}`;
}

export async function mockLogout(): Promise<void> {
  await delay(150);
}

export async function mockUpdatePassword(_newPassword: string): Promise<void> {
  await delay(220);
}

export async function mockFindUserProfile(userId?: string): Promise<FindUserProfileRsp> {
  await delay(180);
  const id = userId || mockCurrentUserId;
  const user = mockUsers.get(id) ?? mockUsers.get('10001')!;
  const publishedCount = mockNotes.filter((n) => n.creatorId === user.userId).length;
  return {
    ...user,
    followingTotal:
      user.userId === mockCurrentUserId ? String(followingUserIds.size) : user.followingTotal,
    noteTotal: String(publishedCount),
  };
}

export async function mockUpdateUserInfo(payload: UpdateUserInfoPayload): Promise<void> {
  await delay(280);
  const user = mockUsers.get(payload.userId || mockCurrentUserId);
  if (!user) return;
  if (payload.nickname) user.nickname = payload.nickname;
  if (payload.lumaId) user.lumaId = payload.lumaId;
  if (payload.sex !== undefined) user.sex = payload.sex;
  if (payload.introduction !== undefined) user.introduction = payload.introduction;
  if (payload.avatar) {
    user.avatar = URL.createObjectURL(payload.avatar);
  }
}

// ==================== Recommend & Search Mock ====================
export async function mockRecommendFeed(
  req: RecommendNoteReq
): Promise<PageResponse<RecommendNoteItem>> {
  await delay(260);
  let filtered = mockNotes.filter((n) => n.visible === 0 || n.creatorId === mockCurrentUserId);
  if (req.type === 1) {
    filtered = [...filtered].sort((a, b) => b.likeTotal - a.likeTotal);
  } else if (req.type === 2) {
    filtered = filtered.filter((n) => followingUserIds.has(n.creatorId));
  } else if (req.type === 3) {
    filtered = filtered.filter((n) => n.source === 'topic' || n.topicId === '2' || n.topicId === '4');
  }
  return buildPage(filtered.map(toRecommendItem), req.pageNo || 1, 10);
}

export async function mockSearchNotes(req: SearchNoteReq): Promise<PageResponse<SearchNoteItem>> {
  await delay(260);
  const kw = req.keyword.trim().toLowerCase();
  let list = mockNotes.filter(
    (n) =>
      n.visible === 0 &&
      (!kw ||
        n.title.toLowerCase().includes(kw) ||
        n.content.toLowerCase().includes(kw) ||
        n.topicName.toLowerCase().includes(kw) ||
        n.creatorName.toLowerCase().includes(kw))
  );
  if (req.type !== null && req.type !== undefined) {
    list = list.filter((n) => n.type === req.type);
  }
  if (req.sort === 0) {
    list = [...list].sort((a, b) => b.updateTime.localeCompare(a.updateTime));
  } else if (req.sort === 1) {
    list = [...list].sort((a, b) => b.likeTotal - a.likeTotal);
  } else if (req.sort === 2) {
    list = [...list].sort((a, b) => b.commentTotal - a.commentTotal);
  } else if (req.sort === 3) {
    list = [...list].sort((a, b) => b.collectTotal - a.collectTotal);
  }
  return buildPage(
    list.map((n) => toSearchItem(n, req.keyword)),
    req.pageNo || 1,
    10
  );
}

export async function mockSearchUsers(req: SearchUserReq): Promise<PageResponse<SearchUserItem>> {
  await delay(220);
  const kw = req.keyword.trim().toLowerCase();
  const list: SearchUserItem[] = Array.from(mockUsers.values())
    .filter(
      (u) =>
        !kw ||
        u.nickname.toLowerCase().includes(kw) ||
        u.lumaId.toLowerCase().includes(kw) ||
        (u.introduction || '').toLowerCase().includes(kw)
    )
    .map((u) => {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const highlightNickname = kw
        ? u.nickname.replace(new RegExp(escaped, 'gi'), (m) => `<em>${m}</em>`)
        : u.nickname;
      return {
        userId: u.userId,
        nickname: u.nickname,
        highlightNickname,
        avatar: u.avatar,
        lumaId: u.lumaId,
        noteTotal: Number(u.noteTotal) || 0,
        fansTotal: u.fansTotal,
      };
    });
  return buildPage(list, req.pageNo || 1, 10);
}

export async function mockSuggestNotes(keyword: string): Promise<string[]> {
  await delay(120);
  const kw = keyword.trim().toLowerCase();
  if (!kw) return [];
  const pool = [
    '杭州深秋 Citywalk 路线',
    '手冲咖啡豆推荐',
    '极简桌面搭配 2026',
    '60㎡ 小户型客厅改造',
    '富士 NC 胶片直出参数',
    '周末森林露营装备清单',
    '法式吐司早餐 10 分钟做法',
    '秋冬燕麦色大衣穿搭',
  ];
  const matched = pool.filter((s) => s.toLowerCase().includes(kw));
  return matched.length > 0 ? matched.slice(0, 6) : [`${keyword} 攻略`, `${keyword} 推荐`, `${keyword} 打卡`];
}

export async function mockTrendingNotes(
  req: TrendingNoteReq
): Promise<PageResponse<SearchNoteItem>> {
  await delay(220);
  const sorted = [...mockNotes]
    .filter((n) => n.visible === 0)
    .sort((a, b) => b.likeTotal + b.collectTotal - (a.likeTotal + a.collectTotal));
  return buildPage(
    sorted.map((n) => toSearchItem(n)),
    req.pageNo || 1,
    10
  );
}

// ==================== Note Mock ====================
export async function mockFindNoteDetail(id: string): Promise<NoteDetail> {
  await delay(180);
  const found = mockNotes.find((n) => n.id === id);
  if (!found) {
    throw new Error('笔记不存在或已被删除');
  }
  return {
    id: found.id,
    type: found.type,
    title: found.title,
    content: found.content,
    imgUris: found.imgUris,
    topicId: found.topicId,
    topicName: found.topicName,
    creatorId: found.creatorId,
    creatorName: found.creatorName,
    avatar: found.avatar,
    videoUri: found.videoUri,
    updateTime: found.updateTime,
    visible: found.visible,
    isTop: found.isTop,
    isLiked: likedNoteIds.has(found.id) ? 1 : 0,
    isCollected: collectedNoteIds.has(found.id) ? 1 : 0,
    likeTotal: found.likeTotal,
    collectTotal: found.collectTotal,
    commentTotal: found.commentTotal,
  };
}

export async function mockIsLikedAndCollected(noteId: string): Promise<NoteIsLikedAndCollected> {
  await delay(100);
  return {
    noteId,
    isLiked: likedNoteIds.has(noteId),
    isCollected: collectedNoteIds.has(noteId),
  };
}

export async function mockLikeNote(id: string): Promise<void> {
  await delay(120);
  if (!likedNoteIds.has(id)) {
    likedNoteIds.add(id);
    const n = mockNotes.find((item) => item.id === id);
    if (n) n.likeTotal += 1;
  }
}

export async function mockUnlikeNote(id: string): Promise<void> {
  await delay(120);
  if (likedNoteIds.has(id)) {
    likedNoteIds.delete(id);
    const n = mockNotes.find((item) => item.id === id);
    if (n) n.likeTotal = Math.max(0, n.likeTotal - 1);
  }
}

export async function mockCollectNote(id: string): Promise<void> {
  await delay(120);
  if (!collectedNoteIds.has(id)) {
    collectedNoteIds.add(id);
    const n = mockNotes.find((item) => item.id === id);
    if (n) n.collectTotal += 1;
  }
}

export async function mockUncollectNote(id: string): Promise<void> {
  await delay(120);
  if (collectedNoteIds.has(id)) {
    collectedNoteIds.delete(id);
    const n = mockNotes.find((item) => item.id === id);
    if (n) n.collectTotal = Math.max(0, n.collectTotal - 1);
  }
}

export async function mockPublishNote(req: PublishNoteReq): Promise<void> {
  await delay(320);
  const user = mockUsers.get(mockCurrentUserId)!;
  const topic = PRESET_TOPICS.find((t) => t.id === req.topicId) ?? PRESET_TOPICS[0];
  const newNote: MockNoteRecord = {
    id: `1800000000000${Date.now().toString().slice(-6)}`,
    type: req.type,
    title: req.title || '无标题笔记',
    content: req.content || '',
    imgUris:
      req.imgUris && req.imgUris.length > 0
        ? req.imgUris
        : ['https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=900&q=80'],
    videoUri: req.videoUri,
    topicId: topic.id,
    topicName: topic.name,
    creatorId: user.userId,
    creatorName: user.nickname,
    avatar: user.avatar,
    updateTime: new Date().toISOString().replace('T', ' ').slice(0, 19),
    visible: 0,
    isTop: false,
    likeTotal: 0,
    collectTotal: 0,
    commentTotal: 0,
    source: 'trending',
  };
  mockNotes.unshift(newNote);
}

export async function mockUpdateNote(req: UpdateNoteReq): Promise<void> {
  await delay(240);
  const n = mockNotes.find((item) => item.id === req.id);
  if (!n) throw new Error('笔记不存在');
  if (req.title !== undefined) n.title = req.title;
  if (req.content !== undefined) n.content = req.content;
  if (req.imgUris) n.imgUris = req.imgUris;
  if (req.videoUri !== undefined) n.videoUri = req.videoUri;
  n.updateTime = new Date().toISOString().replace('T', ' ').slice(0, 19);
}

export async function mockDeleteNote(id: string): Promise<void> {
  await delay(200);
  const idx = mockNotes.findIndex((item) => item.id === id);
  if (idx >= 0) mockNotes.splice(idx, 1);
}

export async function mockVisibleOnlyMe(id: string): Promise<void> {
  await delay(180);
  const n = mockNotes.find((item) => item.id === id);
  if (n) n.visible = 1;
}

export async function mockTopNote(id: string, isTop: boolean): Promise<void> {
  await delay(180);
  const n = mockNotes.find((item) => item.id === id);
  if (n) n.isTop = isTop;
}

export async function mockFindPublishedNotes(
  req: FindPublishedNoteListReq
): Promise<FindPublishedNoteListRsp> {
  await delay(200);
  const list: NoteListItem[] = mockNotes
    .filter(
      (n) =>
        n.creatorId === req.userId &&
        (n.visible === 0 || req.userId === mockCurrentUserId)
    )
    .sort((a, b) => Number(b.isTop) - Number(a.isTop))
    .map((n) => ({
      noteId: n.id,
      type: n.type,
      cover: n.imgUris[0] || '',
      videoUri: n.videoUri,
      title: n.title,
      creatorId: n.creatorId,
      nickname: n.creatorName,
      avatar: n.avatar,
      likeTotal: String(n.likeTotal),
      isLiked: likedNoteIds.has(n.id),
      isTop: n.isTop,
      visible: n.visible,
    }));
  return { notes: list, nextCursor: null };
}

export async function mockUploadFile(file: File): Promise<string> {
  await delay(300);
  return URL.createObjectURL(file);
}

// ==================== Comment Mock ====================
export async function mockCommentList(
  noteId: string,
  pageNo: number
): Promise<PageResponse<CommentItem>> {
  await delay(180);
  const rows = mockComments
    .filter((c) => c.noteId === noteId)
    .map((c) => ({
      ...c.comment,
      childCommentTotal: c.children.length,
      isLiked: likedCommentIds.has(c.comment.commentId),
      firstReplyComment: c.children[0]
        ? {
            commentId: c.children[0].commentId,
            userId: c.children[0].userId,
            avatar: c.children[0].avatar,
            nickname: c.children[0].nickname,
            content: c.children[0].content,
            createTime: c.children[0].createTime,
            likeTotal: c.children[0].likeTotal,
          }
        : undefined,
    }));
  return buildPage(rows, pageNo, 10);
}

export async function mockChildCommentList(
  parentCommentId: string,
  pageNo: number
): Promise<PageResponse<ChildCommentItem>> {
  await delay(160);
  const entry = mockComments.find((c) => c.comment.commentId === parentCommentId);
  const children = (entry?.children ?? []).map((ch) => ({
    ...ch,
    isLiked: likedCommentIds.has(ch.commentId),
  }));
  return buildPage(children, pageNo, 10);
}

export async function mockPublishComment(req: PublishCommentReq): Promise<void> {
  await delay(220);
  const user = mockUsers.get(mockCurrentUserId)!;
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const note = mockNotes.find((n) => n.id === req.noteId);
  if (note) note.commentTotal += 1;

  if (req.replyCommentId) {
    const parent = mockComments.find(
      (c) =>
        c.comment.commentId === req.replyCommentId ||
        c.children.some((ch) => ch.commentId === req.replyCommentId)
    );
    if (parent) {
      const targetChild = parent.children.find((ch) => ch.commentId === req.replyCommentId);
      parent.children.push({
        commentId: `20${Date.now().toString().slice(-6)}`,
        userId: user.userId,
        avatar: user.avatar,
        nickname: user.nickname,
        content: req.content || '',
        imageUrl: req.imageUrl,
        createTime: now,
        likeTotal: 0,
        replyUserId: targetChild ? targetChild.userId : parent.comment.userId,
        replyUserName: targetChild ? targetChild.nickname : parent.comment.nickname,
      });
      return;
    }
  }

  mockComments.unshift({
    noteId: req.noteId,
    comment: {
      commentId: `20${Date.now().toString().slice(-6)}`,
      userId: user.userId,
      avatar: user.avatar,
      nickname: user.nickname,
      content: req.content || '',
      imageUrl: req.imageUrl,
      createTime: now,
      likeTotal: 0,
      childCommentTotal: 0,
      heat: 10,
    },
    children: [],
  });
}

export async function mockDeleteComment(commentId: string): Promise<void> {
  await delay(180);
  const topIdx = mockComments.findIndex((c) => c.comment.commentId === commentId);
  if (topIdx >= 0) {
    mockComments.splice(topIdx, 1);
    return;
  }
  for (const entry of mockComments) {
    const chIdx = entry.children.findIndex((ch) => ch.commentId === commentId);
    if (chIdx >= 0) {
      entry.children.splice(chIdx, 1);
      return;
    }
  }
}

export async function mockLikeComment(commentId: string, like: boolean): Promise<void> {
  await delay(100);
  if (like) likedCommentIds.add(commentId);
  else likedCommentIds.delete(commentId);

  for (const entry of mockComments) {
    if (entry.comment.commentId === commentId) {
      entry.comment.likeTotal = Math.max(0, Number(entry.comment.likeTotal) + (like ? 1 : -1));
      return;
    }
    const ch = entry.children.find((c) => c.commentId === commentId);
    if (ch) {
      ch.likeTotal = Math.max(0, Number(ch.likeTotal) + (like ? 1 : -1));
      return;
    }
  }
}

// ==================== Relation Mock ====================
export function mockIsFollowing(userId: string): boolean {
  return followingUserIds.has(userId);
}

export async function mockFollowUser(followUserId: string): Promise<void> {
  await delay(140);
  if (followUserId === mockCurrentUserId) throw new Error('不能关注自己');
  followingUserIds.add(followUserId);
}

export async function mockUnfollowUser(unfollowUserId: string): Promise<void> {
  await delay(140);
  followingUserIds.delete(unfollowUserId);
}

export async function mockFollowingList(
  _userId: string,
  pageNo: number
): Promise<PageResponse<FollowingUserItem>> {
  await delay(180);
  const list: FollowingUserItem[] = Array.from(followingUserIds)
    .map((id) => mockUsers.get(id))
    .filter((u): u is MockUserRecord => Boolean(u))
    .map((u) => ({
      userId: u.userId,
      avatar: u.avatar,
      nickname: u.nickname,
      introduction: u.introduction,
    }));
  return buildPage(list, pageNo, 10);
}

export async function mockFansList(
  _userId: string,
  pageNo: number
): Promise<PageResponse<FansUserItem>> {
  await delay(180);
  const list: FansUserItem[] = Array.from(mockUsers.values())
    .filter((u) => u.userId !== mockCurrentUserId)
    .map((u) => ({
      userId: u.userId,
      avatar: u.avatar,
      nickname: u.nickname,
      fansTotal: u.fansTotal,
      noteTotal: u.noteTotal,
    }));
  return buildPage(list, pageNo, 10);
}

// ==================== AI Agent Mock ====================
export async function mockSearchSummary(req: SearchSummaryReq): Promise<SearchSummaryRsp> {
  await delay(420);
  const kw = req.keyword.trim();
  const matched = mockNotes.filter(
    (n) =>
      n.title.includes(kw) ||
      n.content.includes(kw) ||
      n.topicName.includes(kw)
  );
  const targetNotes = matched.length > 0 ? matched : mockNotes.slice(0, 3);

  return {
    summary: `### 关于「${kw}」的社区高热笔记总结\n\n基于 Elasticsearch 热度召回（点赞 0.5 / 收藏 0.3 / 评论 0.2 + 7 天时间衰减）为你提炼出核心共识：\n\n- **高频亮点**：社区创作者普遍强调「松弛感」与「可复用细节」，例如具体路线时间点、直出参数或清单化改造步骤。\n- **实用建议**：优先参考高收藏比笔记中的避坑贴士，避开周末高峰时段体验更佳。\n- **延展灵感**：可结合相关话题继续探索同风格图文与实拍案例。`,
    notes: targetNotes.map((n) => ({
      noteId: n.id,
      title: n.title,
      cover: n.imgUris[0] || '',
      nickname: n.creatorName,
      avatar: n.avatar,
      likeTotal: n.likeTotal,
      collectTotal: n.collectTotal,
      commentTotal: n.commentTotal,
      topic: n.topicName,
      createTime: n.updateTime,
    })),
    relatedTopics: ['城市漫步(24)', '咖啡探店(18)', '居家好物(15)', '摄影构图(12)'],
  };
}

export async function mockAgentChat(req: AgentChatReq): Promise<AgentChatRsp> {
  await delay(450);
  const isBlocked = /违禁|违法|违规测试/.test(req.input);
  const sessionId = req.sessionId || `mock-session-${Date.now()}`;
  const outputs: AgentOutput[] = [
    {
      agentName: 'content-understanding',
      success: true,
      output: JSON.stringify(
        {
          intent: '生活社区笔记创作辅助',
          keywords: [req.input.slice(0, 10), '种草文案', '标题优化'],
          suggestedTone: '真诚、具象、轻快',
        },
        null,
        2
      ),
    },
    {
      agentName: 'content-moderation',
      success: true,
      output: JSON.stringify(
        {
          approved: !isBlocked,
          riskLevel: isBlocked ? 'HIGH' : 'LOW',
          reason: isBlocked ? '命中敏感合规规则，已触发审核门禁拦截' : '内容合规，放行创作助手',
        },
        null,
        2
      ),
    },
  ];

  if (isBlocked) {
    const rejected = '内容未通过安全审核门禁（`moderation-gate`）：请修改敏感表述后重试。';
    outputs.push({ agentName: 'moderation-gate', success: true, output: rejected });
    return { sessionId, agentOutputs: outputs, finalResult: rejected };
  }

  const finalResult = buildCreativeDraft(req.input);
  outputs.push({ agentName: 'creative-assistant', success: true, output: finalResult });
  return { sessionId, agentOutputs: outputs, finalResult };
}

function buildCreativeDraft(input: string): string {
  return `### ✨ Luma笔记创作建议

围绕你的想法「**${input.slice(0, 36)}**」，为你生成可直接发布的社区草稿：

#### 1. 高点击标题备选
- 藏不住了！亲测超治愈的 ${input.slice(0, 12)} 体验分享 ✨
- 把周末过成诗｜关于「${input.slice(0, 12)}」的 3 个真实细节
- 少走弯路！一篇讲透 ${input.slice(0, 12)} 的实用清单

#### 2. 正文结构草稿
> 开头用第一人称场景切入，拉近距离。

最近终于把「${input.slice(0, 20)}」安排上了，整理了几个最打动我的小细节：
1. **第一眼氛围**：光线和质感超出预期，随手拍都很有生活气；
2. **实用体验**：节奏很舒服，适合一个人放空或者约三两好友小聚；
3. **避坑贴士**：建议挑工作日下午或周末 14:00 前前往，体验感直接翻倍。

#### 3. 推荐话题标签
\`#城市漫步\` \`#生活美学\` \`#Luma日常\` \`#周末灵感\``;
}

export async function mockStreamAgentChat(
  req: AgentChatReq,
  callbacks: AgentStreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const isBlocked = /违禁|违法|违规测试/.test(req.input);

  const sleep = (ms: number) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, ms);
      signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });

  try {
    await sleep(320);
    callbacks.onAgentResult?.({
      agentName: 'content-understanding',
      success: true,
      output: JSON.stringify({
        intent: '笔记创作与结构润色',
        topic: req.input.slice(0, 14),
        workflow: req.workflow || 'hybrid',
      }),
    });

    await sleep(320);
    callbacks.onAgentResult?.({
      agentName: 'content-moderation',
      success: true,
      output: JSON.stringify({
        approved: !isBlocked,
        riskLevel: isBlocked ? 'HIGH' : 'LOW',
        reason: isBlocked ? '命中内容安全策略，拦截后续生成' : '合规通过',
      }),
    });

    if (isBlocked) {
      await sleep(180);
      callbacks.onAgentResult?.({
        agentName: 'moderation-gate',
        success: true,
        output: '审核门禁已拦截本次生成请求：输入包含敏感测试关键词，请调整内容后重试。',
      });
      callbacks.onDone?.();
      return;
    }

    const draft = buildCreativeDraft(req.input);
    const step = 6;
    for (let i = 0; i < draft.length; i += step) {
      if (signal?.aborted) return;
      callbacks.onChunk?.(draft.slice(i, i + step));
      await sleep(28);
    }
    callbacks.onDone?.();
  } catch (err) {
    if ((err as Error).name === 'AbortError') return;
    callbacks.onError?.((err as Error).message || '模拟流异常');
  }
}
