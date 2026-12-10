### Task 02: Engagement models & schemas

- [x] Completed

**Description**
Add counter columns to `Post`, the `PostView` / `PostVote` tables, counter fields on `PostRead`, and the request/response schemas for engagement endpoints. No routes yet.

**Rationale**
Single source of truth for the data model (plan § Data Model). Thanks to Task 01, adding counters to `PostRead` automatically flows into the list projection (FR-6).

**Technical Instructions**
1. Import `Literal` from `typing` and `UniqueConstraint` from `sqlmodel`.
2. On `Post` add (after `created_at`):
   ```python
   view_count: int = Field(default=0, sa_column_kwargs={"server_default": "0"})
   like_count: int = Field(default=0, sa_column_kwargs={"server_default": "0"})
   dislike_count: int = Field(default=0, sa_column_kwargs={"server_default": "0"})
   ```
3. Add tables after `Post`:
   ```python
   class PostView(SQLModel, table=True):
       __tablename__ = "post_views"
       __table_args__ = (UniqueConstraint("post_id", "visitor_hash", "view_date", name="uq_post_views_visitor_day"),)
       id: Optional[int] = Field(default=None, primary_key=True)
       post_id: int = Field(foreign_key="posts.id", index=True)
       visitor_hash: str = Field(max_length=64)
       view_date: str = Field(max_length=10)  # YYYY-MM-DD (UTC)
       created_at: datetime = Field(default_factory=utcnow)

   class PostVote(SQLModel, table=True):
       __tablename__ = "post_votes"
       __table_args__ = (UniqueConstraint("post_id", "visitor_hash", name="uq_post_votes_visitor"),)
       id: Optional[int] = Field(default=None, primary_key=True)
       post_id: int = Field(foreign_key="posts.id", index=True)
       visitor_hash: str = Field(max_length=64)
       value: int  # 1 = like, -1 = dislike
       created_at: datetime = Field(default_factory=utcnow)
       updated_at: datetime = Field(default_factory=utcnow)
   ```
4. Add `view_count: int = 0`, `like_count: int = 0`, `dislike_count: int = 0` to `PostRead`.
5. Add schemas:
   ```python
   VoteValue = Literal["like", "dislike"]

   class VoteRequest(SQLModel):
       vote: Optional[VoteValue] = None

   class EngagementRead(SQLModel):
       view_count: int
       like_count: int
       dislike_count: int
       my_vote: Optional[VoteValue] = None
   ```
6. In `apps/api/tests/test_posts.py` add a test asserting a created post returns `view_count == like_count == dislike_count == 0` from `GET /api/posts/{slug}` and from `GET /api/posts?include_content=false`.

**Files Touched**
- Modified: `apps/api/src/models.py`
- Modified: `apps/api/tests/test_posts.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```

**Prepared Git Commit**
```text
feat(api): add post engagement models and schemas

- Add view_count/like_count/dislike_count counters (server default 0) to Post
- Add PostView (unique per post/visitor/day) and PostVote (unique per
  post/visitor) tables
- Expose counters on PostRead; add VoteRequest and EngagementRead schemas
- Test counters default to 0 on detail and lightweight list responses
- Verified: cd apps/api && uv run pytest -q
```
