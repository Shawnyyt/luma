-- Leaf segment allocation for new user accounts.
USE `leaf`;

CREATE TABLE IF NOT EXISTS leaf_alloc (
    biz_tag VARCHAR(128) NOT NULL,
    max_id BIGINT NOT NULL,
    step INT NOT NULL,
    update_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (biz_tag)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO leaf_alloc (biz_tag, max_id, step)
SELECT 'leaf-segment-user-id', GREATEST(10000, COALESCE(MAX(id), 0)), 1000
FROM luma.t_user
HAVING NOT EXISTS (
    SELECT 1 FROM leaf_alloc WHERE biz_tag = 'leaf-segment-user-id'
);

INSERT INTO leaf_alloc (biz_tag, max_id, step)
SELECT 'leaf-segment-luma-id',
       GREATEST(10000, COALESCE(MAX(CAST(luma_id AS UNSIGNED)), 0)), 1000
FROM luma.t_user
WHERE luma_id REGEXP '^[0-9]+$'
HAVING NOT EXISTS (
    SELECT 1 FROM leaf_alloc WHERE biz_tag = 'leaf-segment-luma-id'
);
