#!/usr/bin/env python3
"""
初始化 Elasticsearch 的 note 和 user 索引（启用 IK 分词 + title.suggest 补全），
并从本地 luma-mysql 容器读取当前笔记和用户数据全量同步写入 ES。
"""
import json
import subprocess
import sys
import urllib.error
import urllib.request

ES_BASE = "http://127.0.0.1:9200"


def es_request(method: str, path: str, body=None):
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"} if data is not None else {}
    req = urllib.request.Request(f"{ES_BASE}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", errors="ignore")


def query_mysql_json(sql: str):
    cmd = [
        "docker", "exec", "luma-mysql",
        "mysql", "--default-character-set=utf8mb4", "-uroot", "-p123456",
        "--batch", "--raw", "-e", sql,
    ]
    out = subprocess.check_output(cmd, stderr=subprocess.DEVNULL).decode("utf-8")
    lines = [line for line in out.splitlines() if line.strip()]
    if len(lines) <= 1:
        return []
    cols = lines[0].split("\t")
    rows = []
    for line in lines[1:]:
        vals = line.split("\t")
        row = {}
        for k, v in zip(cols, vals):
            row[k] = None if v == "NULL" else v
        rows.append(row)
    return rows


def main():
    # 1. 创建 / 重建 note 索引（含 IK 分词与 title.suggest 补全）
    note_mapping = {
        "mappings": {
            "properties": {
                "id":            {"type": "long"},
                "creator_id":    {"type": "long"},
                "cover":         {"type": "keyword"},
                "title": {
                    "type": "text",
                    "analyzer": "ik_max_word",
                    "search_analyzer": "ik_smart",
                    "fields": {
                        "suggest": {
                            "type": "completion",
                            "analyzer": "ik_max_word"
                        }
                    }
                },
                "topic":         {"type": "text", "analyzer": "ik_max_word", "search_analyzer": "ik_smart"},
                "nickname":      {"type": "keyword"},
                "avatar":        {"type": "keyword"},
                "type":          {"type": "integer"},
                "create_time":   {"type": "date", "format": "yyyy-MM-dd HH:mm:ss"},
                "update_time":   {"type": "date", "format": "yyyy-MM-dd HH:mm:ss"},
                "like_total":    {"type": "integer"},
                "collect_total": {"type": "integer"},
                "comment_total": {"type": "integer"}
            }
        }
    }

    user_mapping = {
        "mappings": {
            "properties": {
                "id":          {"type": "long"},
                "nickname":    {"type": "text", "analyzer": "ik_max_word", "search_analyzer": "ik_smart"},
                "avatar":      {"type": "keyword"},
                "luma_id": {"type": "keyword"},
                "note_total":  {"type": "integer"},
                "fans_total":  {"type": "integer"}
            }
        }
    }

    for idx_name, mapping in [("note", note_mapping), ("user", user_mapping)]:
        es_request("DELETE", f"/{idx_name}")
        code, resp = es_request("PUT", f"/{idx_name}", mapping)
        if code not in (200, 201):
            print(f"[ERROR] Failed to create index '{idx_name}': {code} {resp}", file=sys.stderr)
            sys.exit(1)
        print(f"[OK] Created ES index '{idx_name}'")

    # 2. 同步笔记文档
    note_sql = """
        SELECT n.id, n.creator_id, n.title, n.topic_name AS topic, n.type,
               SUBSTRING_INDEX(IFNULL(n.img_uris, ''), ',', 1) AS cover,
               DATE_FORMAT(n.create_time, '%Y-%m-%d %H:%i:%s') AS create_time,
               DATE_FORMAT(n.update_time, '%Y-%m-%d %H:%i:%s') AS update_time,
               IFNULL(u.nickname, '') AS nickname,
               IFNULL(u.avatar, '') AS avatar,
               IFNULL(nc.like_total, 0) AS like_total,
               IFNULL(nc.collect_total, 0) AS collect_total,
               IFNULL(nc.comment_total, 0) AS comment_total
        FROM luma.t_note n
        LEFT JOIN luma.t_user u ON n.creator_id = u.id
        LEFT JOIN luma.t_note_count nc ON n.id = nc.note_id
        WHERE n.visible = 0 AND n.status = 1
        ORDER BY n.id;
    """
    notes = query_mysql_json(note_sql)
    for r in notes:
        doc = {
            "id": int(r["id"]),
            "creator_id": int(r["creator_id"]),
            "cover": r["cover"] or "",
            "title": r["title"],
            "topic": r["topic"] or "",
            "nickname": r["nickname"] or "",
            "avatar": r["avatar"] or "",
            "type": int(r["type"]),
            "create_time": r["create_time"],
            "update_time": r["update_time"],
            "like_total": int(r["like_total"]),
            "collect_total": int(r["collect_total"]),
            "comment_total": int(r["comment_total"]),
        }
        code, resp = es_request("PUT", f"/note/_doc/{doc['id']}", doc)
        if code not in (200, 201):
            print(f"[ERROR] Index note {doc['id']} failed: {code} {resp}", file=sys.stderr)
            sys.exit(1)
    print(f"[OK] Synced {len(notes)} notes into ES index 'note'")

    # 3. 同步用户文档
    user_sql = """
        SELECT u.id, u.nickname, IFNULL(u.avatar, '') AS avatar, u.luma_id,
               IFNULL(uc.note_total, 0) AS note_total,
               IFNULL(uc.fans_total, 0) AS fans_total
        FROM luma.t_user u
        LEFT JOIN luma.t_user_count uc ON u.id = uc.user_id
        WHERE u.status = 0 AND u.is_deleted = 0
        ORDER BY u.id;
    """
    users = query_mysql_json(user_sql)
    for r in users:
        doc = {
            "id": int(r["id"]),
            "nickname": r["nickname"],
            "avatar": r["avatar"] or "",
            "luma_id": r["luma_id"],
            "note_total": int(r["note_total"]),
            "fans_total": int(r["fans_total"]),
        }
        code, resp = es_request("PUT", f"/user/_doc/{doc['id']}", doc)
        if code not in (200, 201):
            print(f"[ERROR] Index user {doc['id']} failed: {code} {resp}", file=sys.stderr)
            sys.exit(1)
    print(f"[OK] Synced {len(users)} users into ES index 'user'")

    es_request("POST", "/note,user/_refresh")
    print("[OK] Refreshed ES indices")


if __name__ == "__main__":
    main()
