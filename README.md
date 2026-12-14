# Luma

Luma 是一个前后端分离的生活内容社区项目，后端基于 Spring Cloud Alibaba 微服务架构构建，前端基于 React 19 + TypeScript + Vite 6 + Tailwind CSS v4 构建。项目围绕用户、认证、笔记、评论、点赞计数、关注关系、搜索、推荐、对象存储和 Spring AI 多 Agent 等场景拆分微服务，重点覆盖内容社区常见的高并发写入、异步削峰、缓存加速、搜索索引、数据同步、乐观 UI 交互与流式 AI 创作能力。

这个仓库适合作为微服务全栈项目实战、前后端分离架构学习、面试项目沉淀和二次开发基础。

## 核心能力

- 用户体系：注册登录、验证码、密码更新、用户资料、用户权限上下文。
- 内容发布：笔记发布、笔记查询、图片上传、内容状态管理。
- 社区互动：评论、点赞、收藏、关注、粉丝列表、互动计数。
- 搜索能力：基于 Elasticsearch 构建笔记搜索、用户搜索和搜索建议。
- 推荐能力：推荐服务独立拆分，支持个性化内容分发扩展。
- 异步处理：通过 RocketMQ 解耦评论、计数、缓存删除、数据同步等链路。
- 缓存体系：Redis 承担热点数据、登录态、布隆过滤、计数等缓存场景，Caffeine 用于本地缓存。
- 对象存储：支持 MinIO 和阿里云 OSS，统一承接图片和文件上传。
- 数据同步：结合 Canal、MQ、定时任务等机制维护搜索索引和冗余数据一致性。
- AI Agent：提供 AI Agent 服务，用于内容理解、内容审核、搜索总结和创作辅助等扩展场景。

## 技术栈

| 类型 | 技术 |
| --- | --- |
| 前端框架 | React 19、TypeScript 5、Vite 6、pnpm |
| 前端状态与交互 | TanStack Query v5、Zustand、React Router v7、Axios、fetch SSE |
| 前端样式与组件 | Tailwind CSS v4、Radix UI、lucide-react、sonner、react-markdown、DOMPurify |
| 后端基础框架 | Java 17、Spring Boot 3.0.2（Agent 模块 3.5.0）、Spring Cloud 2022.0.0 |
| 微服务生态 | Spring Cloud Alibaba、Nacos、OpenFeign、Gateway、Sentinel |
| 数据存储 | MySQL、Redis（含 Roaring Bitmap / Bloom）、Cassandra、Elasticsearch |
| 消息与同步 | RocketMQ、Canal、XXL-JOB |
| 权限认证 | Sa-Token |
| ORM 与工具 | MyBatis、Druid、MapStruct、Lombok、Hutool、Guava |
| 缓存 | Redis、Caffeine |
| 文件存储 | MinIO、Aliyun OSS |
| AI 能力 | Spring AI 1.0 |
| 构建与部署 | Maven 多模块工程、Docker Compose、Nginx |

## 整体架构

```mermaid
flowchart TB
    Client[Web / App Client] --> Gateway[luma-gateway<br/>API Gateway]

    Gateway --> Auth[luma-auth<br/>认证服务]
    Gateway --> User[luma-user<br/>用户服务]
    Gateway --> Note[luma-note<br/>笔记服务]
    Gateway --> Comment[luma-comment<br/>评论服务]
    Gateway --> Search[luma-search<br/>搜索服务]
    Gateway --> Recommend[luma-recommend<br/>推荐服务]
    Gateway --> Agent[luma-agent<br/>AI Agent]

    Note --> Oss[luma-oss<br/>对象存储服务]
    Note --> IdGen[luma-distributed-id-generator<br/>ID 生成服务]
    Comment --> Count[luma-count<br/>计数服务]
    User --> Relation[luma-user-relation<br/>关系服务]
    Note --> Kv[luma-kv<br/>KV 服务]

    Auth --> Redis[(Redis)]
    User --> MySQL[(MySQL)]
    Note --> MySQL
    Comment --> MySQL
    Count --> Redis
    Search --> ES[(Elasticsearch)]
    Oss --> MinIO[(MinIO / Aliyun OSS)]

    Note --> MQ[(RocketMQ)]
    Comment --> MQ
    Relation --> MQ
    MQ --> Count
    MQ --> Search

    Nacos[(Nacos)] -.注册发现 / 配置.-> Gateway
    Nacos -.注册发现 / 配置.-> Auth
    Nacos -.注册发现 / 配置.-> User
    Nacos -.注册发现 / 配置.-> Note
    Nacos -.注册发现 / 配置.-> Comment
    Nacos -.注册发现 / 配置.-> Search
```

## 核心业务流程

### 登录认证流程

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Gateway
    participant A as Auth Service
    participant U as User Service
    participant R as Redis

    C->>G: 登录请求
    G->>A: 转发登录
    A->>U: 查询用户信息
    U-->>A: 返回账号资料
    A->>A: 校验密码 / 验证码
    A->>R: 写入登录态 / Token
    A-->>G: 返回 Token
    G-->>C: 登录成功
```

### 笔记发布流程

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Gateway
    participant N as Note Service
    participant O as OSS Service
    participant I as ID Service
    participant DB as MySQL
    participant MQ as RocketMQ
    participant S as Search Service
    participant R as Recommend Service

    C->>G: 发布笔记
    G->>N: 转发请求
    N->>I: 获取分布式 ID
    I-->>N: 返回 noteId
    N->>O: 上传图片 / 文件
    O-->>N: 返回资源 URL
    N->>DB: 保存笔记主数据
    N->>MQ: 发送笔记发布事件
    MQ-->>S: 构建搜索索引
    MQ-->>R: 更新推荐候选数据
    N-->>G: 发布成功
    G-->>C: 返回笔记信息
```

### 评论与计数异步链路

```mermaid
flowchart LR
    UserAction[用户评论 / 点赞 / 取消点赞] --> Comment[luma-comment]
    Comment --> CommentDB[(评论库)]
    Comment --> MQ[(RocketMQ)]

    MQ --> CountConsumer[计数消费]
    CountConsumer --> Count[luma-count]
    Count --> Redis[(Redis 计数缓存)]
    Count --> CountDB[(计数持久化)]

    MQ --> CacheConsumer[缓存失效消费]
    CacheConsumer --> NoteCache[删除笔记详情缓存]

    MQ --> HotConsumer[热度更新消费]
    HotConsumer --> HotScore[更新评论 / 笔记热度]
```

### 搜索数据同步流程

```mermaid
flowchart TB
    MySQL[(MySQL 业务库)] --> Canal[Canal 监听 binlog]
    Canal --> SearchSync[luma-search<br/>数据同步逻辑]
    SearchSync --> ES[(Elasticsearch Index)]

    NoteEvent[笔记发布 / 更新事件] --> MQ[(RocketMQ)]
    MQ --> SearchSync

    Client[Client] --> Gateway[Gateway]
    Gateway --> SearchAPI[Search API]
    SearchAPI --> ES
    ES --> SearchAPI
    SearchAPI --> Gateway
    Gateway --> Client
```

### AI Agent 调用链路

```mermaid
flowchart LR
    Client[Client] --> Gateway[Gateway]
    Gateway --> Agent[luma-agent]
    Agent --> SearchTool[搜索工具]
    Agent --> RecommendTool[推荐工具]
    Agent --> ModerationTool[内容审核工具]
    Agent --> LLM[Spring AI / LLM]

    SearchTool --> Search[luma-search]
    RecommendTool --> Recommend[luma-recommend]
    ModerationTool --> Note[luma-note]
    Agent --> Redis[(Redis Chat Memory)]
```

## 模块说明

| 模块 | 说明 |
| --- | --- |
| `luma-framework` | 公共基础框架、通用工具、上下文组件和业务 starter |
| `luma-gateway` | API 网关服务，承接统一入口、路由转发和认证上下文传递 |
| `luma-auth` | 登录认证、验证码、密码更新、短信发送和 Token 管理 |
| `luma-user` | 用户注册、用户资料、账号信息和用户查询 |
| `luma-note` | 笔记发布、笔记查询、笔记状态、可见性和内容主链路 |
| `luma-comment` | 评论发布、删除、分页查询、评论点赞和评论热度 |
| `luma-count` | 用户、笔记、评论等计数能力 |
| `luma-user-relation` | 关注、取关、粉丝列表、关注列表和关系缓存 |
| `luma-kv` | 通用 KV 存储服务 |
| `luma-distributed-id-generator` | 分布式 ID 生成服务 |
| `luma-oss` | 文件上传，支持 MinIO 和阿里云 OSS |
| `luma-search` | Elasticsearch 搜索、索引构建、搜索建议和数据同步 |
| `luma-recommend` | 个性化推荐服务 |
| `luma-data-align` | 数据同步、补偿和对齐任务 |
| `luma-agent` | AI Agent 服务，扩展内容理解、审核、总结和辅助创作 |
| `luma-benchmark` | 性能测试、算法验证和基准测试 |
| `luma-web` | 前后端分离 Web 客户端（React 19 + Vite + Tailwind v4，支持 Mock / 真实网关热切换） |
| `docker` | 本地中间件 Docker Compose 编排与初始化脚本（MySQL / Redis / ES / Cassandra / RocketMQ） |

## 目录结构

```text
luma
├── docker
├── luma-web
├── luma-framework
├── luma-gateway
├── luma-auth
├── luma-user
├── luma-note
├── luma-comment
├── luma-count
├── luma-user-relation
├── luma-kv
├── luma-distributed-id-generator
├── luma-oss
├── luma-search
├── luma-recommend
├── luma-data-align
├── luma-agent
└── luma-benchmark
```

## 本地环境

建议准备以下基础组件：

- JDK 17
- Maven 3.8+
- MySQL
- Redis
- Nacos
- RocketMQ
- Elasticsearch
- Canal
- MinIO 或阿里云 OSS

不同服务依赖的中间件不完全相同，可以按需要单独启动对应模块。

## 配置说明

项目配置主要位于各服务的：

```text
src/main/resources/config/
```

常见配置文件：

- `application.yml`
- `application-dev.yml`
- `application-prod.yml`
- `bootstrap.yml`

涉及云服务密钥时，不要把真实密钥写入 Git。推荐通过环境变量或部署平台的 Secret 管理能力注入：

```bash
ALIYUN_ACCESS_KEY_ID=your-access-key-id
ALIYUN_ACCESS_KEY_SECRET=your-access-key-secret
ALIYUN_OSS_ACCESS_KEY=your-oss-access-key
ALIYUN_OSS_SECRET_KEY=your-oss-secret-key
```

## 构建项目

在项目根目录执行：

```bash
mvn clean package -DskipTests
```

只构建指定模块及其依赖：

```bash
mvn clean package -pl luma-auth -am -DskipTests
```

## 启动服务

先启动依赖的中间件和注册配置中心，再按业务依赖启动各服务。常见启动顺序可以参考：

```mermaid
flowchart LR
    Infra[基础组件<br/>Nacos / MySQL / Redis / MQ / ES] --> Base[基础服务<br/>ID / KV / User]
    Base --> Biz[业务服务<br/>Auth / OSS / Note / Count / Comment / Relation]
    Biz --> Extend[扩展服务<br/>Search / Recommend / Agent]
    Extend --> Gateway[Gateway]
    Gateway --> Client[Client]
```

推荐顺序：

1. Nacos、MySQL、Redis、RocketMQ、Elasticsearch、Canal、MinIO
2. `luma-distributed-id-generator`
3. `luma-kv`
4. `luma-user`
5. `luma-auth`
6. `luma-oss`
7. `luma-note`
8. `luma-count`
9. `luma-comment`
10. `luma-user-relation`
11. `luma-search`
12. `luma-recommend`
13. `luma-agent`
14. `luma-gateway`

单个 Spring Boot 服务可以在对应模块目录下启动：

```bash
mvn spring-boot:run
```

## 启动前端（luma-web）

```bash
cd luma-web
pnpm install
pnpm dev
```

打开 `http://localhost:5173`：
- 支持一键切换 **Mock 演示模式**（无需启动后端即可完整体验）与 **真实网关模式**（通过 Vite `/api` 代理转发至 `luma-gateway:8000`）。
- 生产环境可直接通过 `luma-web/Dockerfile` 与 `luma-web/nginx.conf` 独立容器部署（已针对 AI SSE 流式接口关闭代理缓冲）。

## 适合展示的项目亮点

- 微服务边界清晰：按内容社区核心领域拆分服务，接口层和业务层职责明确。
- 高并发场景覆盖完整：评论、点赞、计数、关注等链路具备缓存、异步和削峰设计。
- 搜索链路独立：业务写入和搜索索引构建解耦，便于扩展重建索引、搜索建议和排序策略。
- 数据一致性有补偿思路：通过 MQ、Canal、定时任务和数据对齐服务处理最终一致性。
- 可扩展性强：推荐、AI Agent、Benchmark 单独拆分，方便扩展算法、模型和评测能力。

## 安全注意事项

- 不要提交真实数据库密码、Redis 密码、阿里云 AccessKey、OSS Secret 等敏感信息。
- `target/`、日志文件、IDE 配置和构建产物不应进入 Git。
- 本地开发建议使用 `dev` 配置，生产部署使用独立的配置中心或 Secret 管理。
- 如果 GitHub Push Protection 拦截推送，需要从提交历史中彻底移除密钥，而不是只修改最新文件。
