# Lesson 02: Python Basics & `uv` Setup

> **Reading time:** ~4 minutes | **Prerequisites:** [Lesson 01](01-monorepo-basics.md)

## What You'll Learn
- Why our backend (`apps/api`) is written in **Python**.
- What a **virtual environment** is (and why we never install packages globally).
- How **`uv`** and `pyproject.toml` manage Python versions and libraries.

---

## The Big Idea (Plain English)

In Lesson 01, we compared `apps/api/` to the **Kitchen** of a restaurant. Our kitchen runs on **Python**—a programming language famous for being readable, almost like plain English.

Here is a problem every Python beginner hits:
Suppose Project A needs `Library v1`, and Project B needs `Library v2`. If you install both into your computer's main Python folder, they clash and break each other.

The solution is a **Virtual Environment** (often a hidden `.venv/` folder inside `apps/api/`). Think of `.venv/` as a **private toolbox** just for this project. Everything `apps/api` needs lives inside its own box, completely isolated from the rest of your computer.

Managing Python versions and `.venv/` folders used to require three or four slow tools. Today, we use one fast tool called **`uv`** (think of it as `npm`, but for Python).

---

## Inside `apps/api/pyproject.toml`

Just like `package.json` is the control panel for JavaScript, **`apps/api/pyproject.toml`** is the control panel for Python:

```toml
[project]
name = "my-personal-website-api"
requires-python = ">=3.12,<3.13"
dependencies = [
    "fastapi>=0.115.0",
    "sqlmodel>=0.0.22",
    "sqlalchemy-cloudflare-d1>=0.3.0",
    "python-multipart>=0.0.12",
]
```

Let's translate each line:
- **`requires-python = ">=3.12,<3.13"`**: Guarantees we run Python 3.12 (the exact version Cloudflare Workers supports).
- **`dependencies`**: Libraries our live website needs to run (`fastapi` for web APIs, `sqlmodel` for databases, etc.).
- **`[dependency-groups] dev`**: Extra tools we only use on our laptop, like `pytest` (for running tests) and `alembic` (for database migrations).
- **`uv.lock`**: A lockfile that records the *exact* versions installed, so your laptop and GitHub Actions install the exact same code.

When you run `uv sync` inside `apps/api/`, `uv` reads `pyproject.toml` + `uv.lock`, creates `.venv/`, and installs everything automatically.

---

## 1-Minute "Try It Yourself" Check

Open your terminal inside this worktree and ask `uv` to run a quick one-line Python check inside `apps/api/`:

```bash
cd apps/api
uv run python -c "print('Hello from Python 3.12!')"
uv run python --version
```

**What just happened?**
`uv run` automatically used the isolated `.venv/` (without you needing to "activate" anything!) and executed Python 3.12.

---

## Next Up
In **Lesson 03**, we'll write our **first FastAPI web endpoint** and test it automatically with `pytest`!
