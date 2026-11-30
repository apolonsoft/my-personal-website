### Task 08: Lesson 08 — Storing Images in Cloudflare R2

- [ ] Pending

#### Full Description
Branch from `lesson/07-blog-crud-endpoints` into `lesson/08-cloudflare-r2-images` and teach object storage vs. databases, Cloudflare R2 buckets (`IMAGES_BUCKET`), and uploading/serving images.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-08-cloudflare-r2-images` from `lesson/07-blog-crud-endpoints`.
2. Add `r2_buckets` binding in `apps/api/wrangler.jsonc`, add `apps/api/src/storage.py` and `apps/api/src/routers/images.py`, register in `main.py`, and add `tests/test_images.py`.
3. Write `LESSON.md` and `lessons/08-cloudflare-r2-images.md` (≤ 750 words), verify with `pytest`, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-08-cloudflare-r2-images/apps/api/wrangler.jsonc` (Modified)
- `../my-personal-website-lessons/lesson-08-cloudflare-r2-images/apps/api/src/storage.py` (Created)
- `../my-personal-website-lessons/lesson-08-cloudflare-r2-images/apps/api/src/routers/images.py` (Created)
- `../my-personal-website-lessons/lesson-08-cloudflare-r2-images/apps/api/src/main.py` (Modified)
- `../my-personal-website-lessons/lesson-08-cloudflare-r2-images/apps/api/tests/test_images.py` (Created)
- `../my-personal-website-lessons/lesson-08-cloudflare-r2-images/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-08-cloudflare-r2-images/lessons/08-cloudflare-r2-images.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-08-cloudflare-r2-images/LESSON.md && cd ../my-personal-website-lessons/lesson-08-cloudflare-r2-images/apps/api && uv run pytest -v
```

#### Prepared Git Commit
```text
docs(lesson-08): add Cloudflare R2 image storage lesson worktree

- Add R2 bucket binding, storage abstraction, /api/images router, and tests
- Write <= 5-minute Lesson 08 guide explaining object storage vs databases
- Verified pytest passes and word count <= 750
```
