-- Running upgrade 0003_post_engagement -> 0004_post_comments

ALTER TABLE posts ADD COLUMN comment_count INTEGER DEFAULT '0' NOT NULL;

ALTER TABLE posts ADD COLUMN comments_enabled BOOLEAN DEFAULT '1' NOT NULL;

CREATE TABLE post_comments (
    id INTEGER NOT NULL, 
    post_id INTEGER NOT NULL, 
    visitor_hash VARCHAR(64), 
    author_name VARCHAR(80) NOT NULL, 
    body VARCHAR(2000) NOT NULL, 
    is_author BOOLEAN DEFAULT '0' NOT NULL, 
    status VARCHAR(16) DEFAULT 'pending' NOT NULL, 
    created_at DATETIME NOT NULL, 
    updated_at DATETIME NOT NULL, 
    edited_at DATETIME, 
    PRIMARY KEY (id), 
    FOREIGN KEY(post_id) REFERENCES posts (id)
);

CREATE INDEX ix_post_comments_post_id ON post_comments (post_id);

CREATE INDEX ix_post_comments_visitor_hash ON post_comments (visitor_hash);

CREATE INDEX ix_post_comments_status ON post_comments (status);

CREATE INDEX ix_post_comments_created_at ON post_comments (created_at);
