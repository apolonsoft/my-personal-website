### Task 09: Lesson 09 — Authentication, Passwords, JWTs & Email

- [ ] Pending

#### Full Description
Branch from `lesson/08-cloudflare-r2-images` into `lesson/09-auth-jwt-and-email` and teach password hashing, JWT tokens, protecting write endpoints, profile endpoints, and Cloudflare `send_email` for password reset.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-09-auth-jwt-and-email` from `lesson/08-cloudflare-r2-images`.
2. Add `security.py`, `auth.py`, `email_service.py`, `routers/auth.py`, `routers/profile.py`, `migrations_d1/0002_auth_and_profile.sql`, `send_email` binding in `wrangler.jsonc`, and auth tests.
3. Write `LESSON.md` and `lessons/09-auth-jwt-and-email.md` (≤ 750 words), verify with `pytest`, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-09-auth-jwt-and-email/apps/api/src/security.py` (Created)
- `../my-personal-website-lessons/lesson-09-auth-jwt-and-email/apps/api/src/auth.py` (Created)
- `../my-personal-website-lessons/lesson-09-auth-jwt-and-email/apps/api/src/email_service.py` (Created)
- `../my-personal-website-lessons/lesson-09-auth-jwt-and-email/apps/api/src/routers/auth.py` (Created)
- `../my-personal-website-lessons/lesson-09-auth-jwt-and-email/apps/api/src/routers/profile.py` (Created)
- `../my-personal-website-lessons/lesson-09-auth-jwt-and-email/apps/api/migrations_d1/0002_auth_and_profile.sql` (Created)
- `../my-personal-website-lessons/lesson-09-auth-jwt-and-email/apps/api/wrangler.jsonc` (Modified)
- `../my-personal-website-lessons/lesson-09-auth-jwt-and-email/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-09-auth-jwt-and-email/lessons/09-auth-jwt-and-email.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-09-auth-jwt-and-email/LESSON.md && cd ../my-personal-website-lessons/lesson-09-auth-jwt-and-email/apps/api && uv run pytest -v
```

#### Prepared Git Commit
```text
docs(lesson-09): add auth, JWT, profile, and email lesson worktree

- Add password hashing, HS256 JWT auth, profile router, and send_email service
- Write <= 5-minute Lesson 09 guide explaining auth and JWTs for beginners
- Verified pytest passes and word count <= 750
```
