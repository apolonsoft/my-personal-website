# Lesson 04: Running Python on Cloudflare Workers

> **Reading time:** ~4 minutes | **Prerequisites:** [Lesson 03](03-first-fastapi-endpoint.md)

## What You'll Learn
- What **Cloudflare Workers** (serverless edge computing) are.
- How `apps/api/wrangler.jsonc` configures a Python Worker.
- How `WorkerEntrypoint` and `asgi.fetch()` connect Cloudflare to FastAPI.

---

## The Big Idea (Plain English)

Normally, if you rent one computer in New York to run your Python backend, a visitor in Tokyo waits for their request to cross the ocean and come back.

**Cloudflare Workers** flip that around: instead of one server in one city, Cloudflare runs your code in **hundreds of data centers worldwide**—close to whoever visits your site—and only wakes up your code when a request arrives (no 24/7 server to babysit).

**Wrangler** is Cloudflare's command-line tool that tests Workers locally on your laptop and deploys them to the cloud.

---

## Inside `apps/api/wrangler.jsonc`

Every Worker needs a settings file. Ours is `apps/api/wrangler.jsonc`:

```jsonc
{
	"name": "my-personal-website-api",
	"main": "src/main.py",
	"compatibility_date": "2025-10-08",
	"compatibility_flags": ["python_workers"]
}
```

- `"name"`: The Worker's name on Cloudflare.
- `"main": "src/main.py"`: Tells Cloudflare which Python file starts the app.
- `"compatibility_flags": ["python_workers"]`: Enables Cloudflare's Python 3.12 runtime!

---

## Inside `apps/api/src/main.py` (The ASGI Bridge)

Cloudflare Workers speak **Workers HTTP** (`fetch(request)`), while FastAPI speaks **ASGI** (a standard Python web format). At the bottom of `apps/api/src/main.py`, we connect the two:

```python
try:
    from workers import WorkerEntrypoint, asgi

    class Default(WorkerEntrypoint):
        async def fetch(self, request: Any) -> Any:
            return await asgi.fetch(_get_app(), request, self.env, self.ctx)

except ImportError:
    Default = None
    app = create_app()
```

Two clever tricks happen here:
1. **`asgi.fetch(...)`** translates Cloudflare's incoming `request` into a FastAPI request, passes along `self.env` (our database and storage bindings!), and returns FastAPI's JSON response.
2. **`try / except ImportError`**: When `pytest` runs on your laptop, `workers` isn't installed—so Python falls back to `app = create_app()`, letting you test locally without Cloudflare!
3. **`_get_app()`**: Delays heavy imports until the very first request arrives, keeping startup super fast.

---

## 1-Minute "Try It Yourself" Check

Read `apps/api/wrangler.jsonc` and the bottom of `apps/api/src/main.py`:

```bash
cat apps/api/wrangler.jsonc
tail -n 20 apps/api/src/main.py
```

Spot `"python_workers"`, `Default(WorkerEntrypoint)`, and `except ImportError`—that's the entire bridge between Cloudflare and Python!

---

## Next Up
In **Lesson 05**, we'll connect a real database (**Cloudflare D1**) using **SQLModel**!
