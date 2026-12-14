-- =====================================================================
-- 04-business-schema.sql
-- 补齐 luma 库缺失的 12 张业务表（用户关系、笔记、评论、统计计数）
-- 说明：用户与 RBAC 相关的 5 张表已在 02-user-schema.sql 中定义，
--      分布式 ID 表 leaf_alloc 已在 03-leaf-registration.sql 中定义。
-- =====================================================================

USE `luma`;

-- ---------------------------------------------------------------------
-- 1. 用户关系表（luma-user-relation）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `t_following` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    `following_user_id` BIGINT UNSIGNED NOT NULL COMMENT '被关注的用户ID',
    `create_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_following` (`user_id`, `following_user_id`),
    KEY `idx_user_create_time` (`user_id`, `create_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户关注表';

CREATE TABLE IF NOT EXISTS `t_fans` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    `fans_user_id` BIGINT UNSIGNED NOT NULL COMMENT '粉丝的用户ID',
    `create_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_fans` (`user_id`, `fans_user_id`),
    KEY `idx_user_create_time` (`user_id`, `create_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户粉丝表';

-- ---------------------------------------------------------------------
-- 2. 频道、话题与笔记表（luma-note）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `t_channel` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `name` VARCHAR(64) NOT NULL COMMENT '频道名称',
    `create_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `update_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    `is_deleted` BIT(1) NOT NULL DEFAULT b'0' COMMENT '逻辑删除(0:未删除 1:已删除)',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_channel_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='频道表';

CREATE TABLE IF NOT EXISTS `t_topic` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `name` VARCHAR(64) NOT NULL COMMENT '话题名称',
    `create_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `update_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    `is_deleted` BIT(1) NOT NULL DEFAULT b'0' COMMENT '逻辑删除(0:未删除 1:已删除)',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_topic_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='话题表';

CREATE TABLE IF NOT EXISTS `t_channel_topic_rel` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `channel_id` BIGINT UNSIGNED NOT NULL COMMENT '频道ID',
    `topic_id` BIGINT UNSIGNED NOT NULL COMMENT '话题ID',
    `create_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `update_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_channel_topic` (`channel_id`, `topic_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='频道-话题关联表';

CREATE TABLE IF NOT EXISTS `t_note` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `title` VARCHAR(128) NOT NULL COMMENT '标题',
    `is_content_empty` BIT(1) NOT NULL DEFAULT b'0' COMMENT '内容是否为空(0:不为空 1:空)',
    `creator_id` BIGINT UNSIGNED NOT NULL COMMENT '发布者用户ID',
    `topic_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '话题ID',
    `topic_name` VARCHAR(64) DEFAULT '' COMMENT '话题名称',
    `is_top` BIT(1) NOT NULL DEFAULT b'0' COMMENT '是否置顶(0:否 1:是)',
    `type` TINYINT NOT NULL DEFAULT 0 COMMENT '类型(0:图文 1:视频)',
    `img_uris` VARCHAR(2048) DEFAULT NULL COMMENT '笔记图片链接(逗号隔开)',
    `video_uri` VARCHAR(512) DEFAULT NULL COMMENT '视频链接',
    `visible` TINYINT NOT NULL DEFAULT 0 COMMENT '可见范围(0:公开 1:仅自己可见)',
    `create_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `update_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    `status` TINYINT NOT NULL DEFAULT 1 COMMENT '状态(0:待审核 1:正常展示 2:被删除 3:被下架)',
    `content_uuid` VARCHAR(64) DEFAULT '' COMMENT '笔记内容UUID(关联Cassandra note_content)',
    PRIMARY KEY (`id`),
    KEY `idx_creator_id` (`creator_id`),
    KEY `idx_topic_id` (`topic_id`),
    KEY `idx_status_visible` (`status`, `visible`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='笔记表';

CREATE TABLE IF NOT EXISTS `t_note_like` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    `note_id` BIGINT UNSIGNED NOT NULL COMMENT '笔记ID',
    `create_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `status` TINYINT NOT NULL DEFAULT 1 COMMENT '点赞状态(0:取消点赞 1:点赞)',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_note` (`user_id`, `note_id`),
    KEY `idx_note_id` (`note_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='笔记点赞表';

CREATE TABLE IF NOT EXISTS `t_note_collection` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    `note_id` BIGINT UNSIGNED NOT NULL COMMENT '笔记ID',
    `create_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `status` TINYINT NOT NULL DEFAULT 1 COMMENT '收藏状态(0:取消收藏 1:收藏)',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_note` (`user_id`, `note_id`),
    KEY `idx_note_id` (`note_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='笔记收藏表';

-- ---------------------------------------------------------------------
-- 3. 评论与评论点赞表（luma-comment）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `t_comment` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `note_id` BIGINT UNSIGNED NOT NULL COMMENT '关联笔记ID',
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT '发布者用户ID',
    `content_uuid` VARCHAR(64) DEFAULT '' COMMENT '评论内容UUID(关联Cassandra comment_content)',
    `is_content_empty` BIT(1) NOT NULL DEFAULT b'0' COMMENT '内容是否为空(0:不为空 1:空)',
    `image_url` VARCHAR(512) DEFAULT '' COMMENT '评论附加图片URL',
    `level` TINYINT NOT NULL DEFAULT 1 COMMENT '级别(1:一级评论 2:二级评论)',
    `reply_total` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '评论被回复次数',
    `like_total` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '评论被点赞次数',
    `parent_id` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '父ID(一级评论为0, 二级评论为一级评论ID)',
    `reply_comment_id` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '回复哪条评论的ID',
    `reply_user_id` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '回复的用户ID',
    `is_top` TINYINT NOT NULL DEFAULT 0 COMMENT '是否置顶(0:否 1:是)',
    `create_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `update_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    `child_comment_total` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '二级评论总数',
    `first_reply_comment_id` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '最早回复的评论ID',
    `heat` DOUBLE NOT NULL DEFAULT 0 COMMENT '评论热度值',
    PRIMARY KEY (`id`),
    KEY `idx_note_level_heat` (`note_id`, `level`, `heat`),
    KEY `idx_parent_level` (`parent_id`, `level`),
    KEY `idx_user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='评论表';

CREATE TABLE IF NOT EXISTS `t_comment_like` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    `comment_id` BIGINT UNSIGNED NOT NULL COMMENT '评论ID',
    `create_time` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_comment` (`user_id`, `comment_id`),
    KEY `idx_comment_id` (`comment_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='评论点赞表';

-- ---------------------------------------------------------------------
-- 4. 统计计数表（luma-count）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `t_user_count` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    `fans_total` BIGINT NOT NULL DEFAULT 0 COMMENT '粉丝总数',
    `following_total` BIGINT NOT NULL DEFAULT 0 COMMENT '关注总数',
    `note_total` BIGINT NOT NULL DEFAULT 0 COMMENT '发布笔记总数',
    `like_total` BIGINT NOT NULL DEFAULT 0 COMMENT '获得点赞总数',
    `collect_total` BIGINT NOT NULL DEFAULT 0 COMMENT '获得收藏总数',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户计数表';

CREATE TABLE IF NOT EXISTS `t_note_count` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `note_id` BIGINT UNSIGNED NOT NULL COMMENT '笔记ID',
    `like_total` BIGINT NOT NULL DEFAULT 0 COMMENT '获得点赞总数',
    `collect_total` BIGINT NOT NULL DEFAULT 0 COMMENT '获得收藏总数',
    `comment_total` BIGINT NOT NULL DEFAULT 0 COMMENT '被评论总数',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_note_id` (`note_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='笔记计数表';
