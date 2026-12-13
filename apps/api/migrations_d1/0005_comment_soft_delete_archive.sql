-- Running upgrade 0004_post_comments -> 0005_comment_soft_delete_archive

ALTER TABLE post_comments ADD COLUMN archived_at DATETIME;

ALTER TABLE post_comments ADD COLUMN deleted_at DATETIME;

ALTER TABLE post_comments ADD COLUMN deleted_by VARCHAR(16);

CREATE INDEX ix_post_comments_archived_at ON post_comments (archived_at);

CREATE INDEX ix_post_comments_deleted_at ON post_comments (deleted_at);
