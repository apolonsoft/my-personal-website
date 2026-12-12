### Task 02: Comment models & Pydantic/SQLModel schemas

- [x] Completed

**Description**
Add `comment_count` and `comments_enabled` columns to `Post`, add the `PostComment` SQLModel table, expose `comment_count` and `comments_enabled` on `PostCreate`, `PostUpdate`, and `PostRead` (flowing into `_LIST_FIELDS` in `routers/posts.py`), and define all request/response schemas for public and admin comment endpoints.

**Rationale**
Establishes the single source of truth for the comment data model and post-level comment controls (`spec.md` FR-1, FR-2, FR-9, FR-10) before creating migrations or services.

**Technical Instructions**
1. In `apps/api/src/models.py`:
   - On `Post` (after `dislike_count`), add:
     ```python
     comment_count: int = Field(default=0, sa_column_kwargs={"server_default": "0"})
     comments_enabled: bool = Field(default=True, sa_column_kwargs={"server_default": "1"})
     ```
   - Add `PostComment(SQLModel, table=True)` after `PostVote`:
     ```python
     class PostComment(SQLModel, table=True):
         """Reader or author comment on a blog post."""

         __tablename__ = "post_comments"

         id: Optional[int] = Field(default=None, primary_key=True)
         post_id: int = Field(foreign_key="posts.id", index=True)
         visitor_hash: Optional[str] = Field(default=None, index=True, max_length=64)
         author_name: str = Field(max_length=80)
         body: str = Field(max_length=2000)
         is_author: bool = Field(default=False, sa_column_kwargs={"server_default": "0"})
         status: str = Field(default="pending", index=True, max_length=16)
         created_at: datetime = Field(default_factory=utcnow, index=True)
         updated_at: datetime = Field(default_factory=utcnow)
         edited_at: Optional[datetime] = Field(default=None)
     ```
   - Add `comments_enabled: bool = True` to `PostCreate`.
   - Add `comments_enabled: Optional[bool] = None` to `PostUpdate`.
   - Add `comment_count: int = 0` and `comments_enabled: bool = True` to `PostRead`.
   - Add comment schemas:
     ```python
     CommentStatus = Literal["pending", "approved"]


     class CommentCreate(SQLModel):
         """Payload for creating a guest or admin comment."""

         author_name: str = Field(default="", max_length=120)
         body: str = Field(min_length=1, max_length=2500)
         website: str = Field(default="", max_length=200)


     class CommentUpdate(SQLModel):
         """Payload for editing a visitor's own comment."""

         body: str = Field(min_length=1, max_length=2500)


     class CommentRead(SQLModel):
         """Public representation of a blog post comment (never exposes visitor_hash)."""

         id: int
         post_id: int
         author_name: str
         body: str
         is_author: bool
         status: CommentStatus
         is_mine: bool = False
         created_at: datetime
         updated_at: datetime
         edited_at: Optional[datetime] = None


     class CommentListResponse(SQLModel):
         """Paginated public comments response plus caller's own pending comments."""

         comments_enabled: bool
         comment_count: int
         is_admin: bool = False
         admin_name: Optional[str] = None
         my_pending: list[CommentRead]
         items: list[CommentRead]
         has_more: bool
         next_offset: Optional[int] = None


     class AdminCommentRead(SQLModel):
         """Moderation queue item including post slug and title."""

         id: int
         post_id: int
         post_slug: str
         post_title: str
         author_name: str
         body: str
         is_author: bool
         status: CommentStatus
         created_at: datetime
         updated_at: datetime
         edited_at: Optional[datetime] = None


     class AdminCommentListResponse(SQLModel):
         """Paginated admin moderation list with total pending count."""

         pending_count: int
         items: list[AdminCommentRead]
         has_more: bool
         next_offset: Optional[int] = None
     ```
2. In `apps/api/tests/test_posts.py`:
   - Extend/add a test asserting a newly created post returns `comment_count == 0` and `comments_enabled is True` on both `GET /api/posts/{slug}` and `GET /api/posts?include_content=false`.

**Files Touched**
- Modified: `apps/api/src/models.py`
- Modified: `apps/api/tests/test_posts.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```
All existing tests plus the new `PostRead` default fields assertion pass.

**Prepared Git Commit**
```text
feat(api): add post comment models and schemas

- Add comment_count and comments_enabled columns to Post and PostCreate/PostUpdate/PostRead
- Add PostComment SQLModel table with post_id, visitor_hash, status, is_author, and edited_at
- Define CommentCreate, CommentUpdate, CommentRead, CommentListResponse, and AdminComment* schemas
- Test default comment_count and comments_enabled on post detail and list responses
- Verified: cd apps/api && uv run pytest -q
```
