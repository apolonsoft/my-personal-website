-- Running upgrade 0002_auth_and_profile -> 0003_post_engagement

ALTER TABLE posts ADD COLUMN view_count INTEGER DEFAULT '0' NOT NULL;

ALTER TABLE posts ADD COLUMN like_count INTEGER DEFAULT '0' NOT NULL;

ALTER TABLE posts ADD COLUMN dislike_count INTEGER DEFAULT '0' NOT NULL;

CREATE TABLE post_views (
    id INTEGER NOT NULL, 
    post_id INTEGER NOT NULL, 
    visitor_hash VARCHAR(64) NOT NULL, 
    view_date VARCHAR(10) NOT NULL, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(post_id) REFERENCES posts (id), 
    CONSTRAINT uq_post_views_visitor_day UNIQUE (post_id, visitor_hash, view_date)
);

CREATE INDEX ix_post_views_post_id ON post_views (post_id);

CREATE TABLE post_votes (
    id INTEGER NOT NULL, 
    post_id INTEGER NOT NULL, 
    visitor_hash VARCHAR(64) NOT NULL, 
    value INTEGER NOT NULL, 
    created_at DATETIME NOT NULL, 
    updated_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(post_id) REFERENCES posts (id), 
    CONSTRAINT uq_post_votes_visitor UNIQUE (post_id, visitor_hash)
);

CREATE INDEX ix_post_votes_post_id ON post_votes (post_id);
