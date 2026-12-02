# Lesson 03: Your First FastAPI Endpoint

> **Reading time:** ~4 minutes | **Prerequisites:** [Lesson 02](02-python-and-uv.md)

## What You'll Learn
- What an **API**, an **HTTP `GET` request**, and **JSON** are.
- How **FastAPI** turns a Python function into a web URL.
- How **`pytest`** automatically checks that your endpoint works.

---

## The Big Idea (Plain English)

Back to our restaurant analogy: when a customer in the Dining Room (`apps/web`) wants something from the Kitchen (`apps/api`), they send a waiter with a short note.

In web development:
- That waiter's trip is an **HTTP request** (for example, `GET /api/health` means *"Please read and return the health status"*).
- The Kitchen's reply is **JSON** (*JavaScript Object Notation*)—a tiny, text-based format that looks just like a Python dictionary:
  ```json
  {"status": "ok", "service": "api", "database": "ok"}
  ```
- **FastAPI** is the Python framework that receives the waiter's note, runs the matching Python function, and sends back the JSON reply.

---

## Inside `apps/api/src/routers/health.py`

Instead of putting every URL in one giant file, FastAPI groups related URLs into **routers**. Look at `apps/api/src/routers/health.py`:

```python
from fastapi import APIRouter, Depends

router = APIRouter(prefix="/api", tags=["health"])

@router.get("/health")
async def health_check(session: Annotated[Session, Depends(get_session)]) -> dict[str, str]:
    """Verify service and database connectivity."""
    session.exec(text("SELECT 1")).first()
    return {"status": "ok", "service": "api", "database": "ok"}
```

Let's read that line by line:
1. `APIRouter(prefix="/api")` puts `/api` in front of every route in this file.
2. `@router.get("/health")` tells FastAPI: *"When someone visits `GET /api/health`, run `health_check()`."*
3. `return {"status": "ok", ...}` returns a Python `dict`, which FastAPI automatically converts into JSON with HTTP status `200 OK`.

Then in `apps/api/src/main.py`, `create_app()` plugs this router into the main app with:
```python
application.include_router(health.router)
```

---

## Automated Testing with `pytest`

How do we know `/api/health` works without opening a browser every time? We write a 5-line test in `apps/api/tests/test_health.py`:

```python
def test_health_check(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "api", "database": "ok"}
```

`TestClient` pretends to be a browser, calls `/api/health`, and `assert` verifies the status is `200` and the JSON matches.

---

## 1-Minute "Try It Yourself" Check

Run the health test inside `apps/api/`:

```bash
cd apps/api
uv run pytest tests/test_health.py -v
```

You should see `test_health_check PASSED`!

---

## Next Up
In **Lesson 04**, we'll see how **Cloudflare Workers** run this Python FastAPI app at the edge!
