-- =====================================================================
-- init-cassandra.cql
-- 创建 luma Keyspace、note_content / comment_content 表并灌入测试正文
-- UUID 与 docker/mysql/init/05-seed-data.sql 严格一一对应
-- =====================================================================

CREATE KEYSPACE IF NOT EXISTS luma
WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1};

USE luma;

CREATE TABLE IF NOT EXISTS note_content (
    id uuid PRIMARY KEY,
    content text
);

CREATE TABLE IF NOT EXISTS comment_content (
    note_id bigint,
    year_month text,
    content_id uuid,
    content text,
    PRIMARY KEY ((note_id, year_month), content_id)
);

-- ---------------------------------------------------------------------
-- 10 篇笔记正文（对应 MySQL luma.t_note.content_uuid）
-- ---------------------------------------------------------------------
INSERT INTO note_content (id, content) VALUES (
    11111111-1111-4111-8111-000000020001,
    '每年深秋去京都，清水寺和岚山总是人山人海。这次特地整理了 5 条清晨几乎没有游客的红叶小径：1. 哲学之道北段清晨 7 点；2. 诗仙堂庭院；3. 真如堂后山台阶；4. 曼殊院门口参道；5. 贵船神社往鞍马方向的溪畔步道。带上 35mm 镜头，光线透过枫叶洒在石阶上的瞬间真的太治愈了。'
);

INSERT INTO note_content (id, content) VALUES (
    11111111-1111-4111-8111-000000020002,
    '阴天出门拍照最怕画面灰蒙蒙，分享一组我常用在富士相机上的 Classic Chrome 配方：胶片模拟 Classic Chrome，颗粒弱/小，白平衡日光 R+2 B-3，高光 -1，阴影 +1，色彩 +2，清晰度 -2。直出就有淡淡的青暖电影调，完全不用后期拉曲线。'
);

INSERT INTO note_content (id, content) VALUES (
    11111111-1111-4111-8111-000000020003,
    '下班太累不想点外卖，10 分钟就能搞定一碗超满足的番茄肥牛乌冬！步骤：1. 两颗熟透的番茄去皮切丁，热油炒出沙；2. 加两勺生抽、一勺番茄酱、半勺蚝油和一碗热水煮沸；3. 放入乌冬面煮 2 分钟，最后下肥牛卷烫变色，撒点葱花和白芝麻出锅，酸甜浓郁超级开胃。'
);

INSERT INTO note_content (id, content) VALUES (
    11111111-1111-4111-8111-000000020004,
    '藏在成都老居民楼底下的一家 30 年老字号牛油火锅，没有网红装修，全靠锅底说话。推荐必点：鲜切吊龙、屠场毛肚、手工虾滑和冰汤圆。中辣锅底越煮越香但不烧胃，人均 80 元吃到扶墙出！'
);

INSERT INTO note_content (id, content) VALUES (
    11111111-1111-4111-8111-000000020005,
    '折腾了半年的桌面终于定稿：27 寸 4K 护眼显示器 + 屏幕挂灯 + 人体工学支架，所有电源线通过桌下理线槽藏得干干净净。桌面只留机械键盘、无线鼠标、一颗温湿度计和一杯手冲咖啡，写代码时的专注度直接翻倍。'
);

INSERT INTO note_content (id, content) VALUES (
    11111111-1111-4111-8111-000000020006,
    '做高并发点赞/收藏计数服务时，直接写 MySQL 很容易把热点行锁死。分享我们的核心实践：前端操作先走 Redis + Lua 原子脚本（配合 Roaring Bitmap 防重），异步发送 RocketMQ，消费者在内存按批次聚合后每隔几秒批量落库，再用夜间数据对齐任务兜底，吞吐量提升了一个数量级。'
);

INSERT INTO note_content (id, content) VALUES (
    11111111-1111-4111-8111-000000020007,
    '租房预算有限也不影响提升幸福感！只花了不到 800 元：铺了一张暖白长绒地毯盖住旧地砖，换上透光不透人的亚麻白纱帘，墙角放一盏 3000K 暖光落地灯和一面全身镜，整个 15 平米小房间瞬间温柔起来。'
);

INSERT INTO note_content (id, content) VALUES (
    11111111-1111-4111-8111-000000020008,
    '秋冬不想每天早上纠结穿什么，锁定「焦糖棕 + 燕麦白 + 深咖」三个核心色系就不会出错。周一焦糖大衣配米白针织，周三深咖西装搭牛仔直筒裤，周五毛呢马甲叠穿条纹衬衫，一套衣橱轻松搭出整周高级感。'
);

INSERT INTO note_content (id, content) VALUES (
    11111111-1111-4111-8111-000000020009,
    '欢迎加入Luma社区！在这里你可以发布图文或视频笔记，给作品打上感兴趣的话题标签，也可以通过搜索与 AI 创作助手获取灵感。记得完善个人头像与简介，关注喜欢的创作者，一起记录生活里的高光时刻吧。'
);

INSERT INTO note_content (id, content) VALUES (
    11111111-1111-4111-8111-000000020010,
    '周末散步刚好赶上一场绝美的橘子海日落，云层从粉紫慢慢染成金橙色，随手用手机按了几张原图直出，晚风吹过来整个人都松弛了下来。'
);

-- ---------------------------------------------------------------------
-- 12 条评论正文（对应 MySQL luma.t_comment，year_month = '2026-12'）
-- ---------------------------------------------------------------------
INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20001, '2026-12', 22222222-2222-4222-8222-000000030001, '诗仙堂真的太安静了，去年去的时候坐在廊下听竹筒敲石头的声音发呆了一整个上午！');
INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20001, '2026-12', 22222222-2222-4222-8222-000000030002, '同感！尤其是早上 9 点刚开门那会儿，阳光斜着照进庭院特别绝。');
INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20001, '2026-12', 22222222-2222-4222-8222-000000030003, '已收藏！打算下个月照着这条路线走一遍。');
INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20001, '2026-12', 22222222-2222-4222-8222-000000030004, '构图太舒服了，请问用的什么焦段呀？');

INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20003, '2026-12', 22222222-2222-4222-8222-000000030005, '今晚照着做了一碗，加了一片芝士进去简直香迷糊了！');
INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20003, '2026-12', 22222222-2222-4222-8222-000000030006, '加芝士是灵魂升级吃法哈哈哈，下次我也试试！');
INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20003, '2026-12', 22222222-2222-4222-8222-000000030007, '打工人救星食谱，番茄一定要炒出沙才够味。');

INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20005, '2026-12', 22222222-2222-4222-8222-000000030008, '求问桌下理线槽是免打孔的吗？看着一点线都不露太强迫症舒适了。');
INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20005, '2026-12', 22222222-2222-4222-8222-000000030009, '是的，夹持式免打孔理线槽，把大插排和显示器电源砖直接放进去就行。');

INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20006, '2026-12', 22222222-2222-4222-8222-000000030010, '干货满满！Roaring Bitmap 配合异步聚合削峰这个思路很实用。');
INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20007, '2026-12', 22222222-2222-4222-8222-000000030011, '暖光落地灯一开氛围感立刻就出来了，低预算改造天花板！');
INSERT INTO comment_content (note_id, year_month, content_id, content) VALUES (20010, '2026-12', 22222222-2222-4222-8222-000000030012, '这片晚霞的颜色太治愈了，手机直出能拍成这样好厉害！');
