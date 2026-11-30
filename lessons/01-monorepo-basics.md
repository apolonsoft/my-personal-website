# Lesson 01: What Is a Monorepo?

> **Reading time:** ~4 minutes | **Prerequisites:** None!

## What You'll Learn
- What a **monorepo** is and why this website has `apps/web` and `apps/api`.
- What the root `package.json` and **npm workspaces** do.
- Why `.gitignore` keeps secret files and heavy folders out of Git.

---

## The Big Idea (Plain English)

Imagine building a restaurant. You have two very different areas:
1. **The Dining Room (`apps/web`)** — what visitors see and click on (our website pages, built with Astro, React, and CSS).
2. **The Kitchen (`apps/api`)** — where blog posts, images, and logins are handled behind the scenes (our Python backend).

Many projects put the Dining Room and the Kitchen in two separate Git repositories. A **monorepo** (*mono* = one, *repo* = repository) keeps **both apps inside one shared project folder**.

Why is that great for a personal website?
- One `git clone` downloads your entire website.
- One command (`npm run dev`) starts both the frontend and backend together.
- When you add a feature, you can update the backend and frontend in a single Pull Request.

---

## How Our Monorepo Is Organized

Look at the top level of this repository:

```text
my-personal-website/
├── apps/
│   ├── api/           # Python + FastAPI backend (Cloudflare Worker)
│   └── web/           # Astro + React + CSS frontend (Cloudflare Worker)
├── scripts/
│   └── dev.mjs        # Starts both apps together locally
├── package.json       # Root control panel (workspaces + shortcut scripts)
└── .gitignore         # Files Git should ignore
```

### 1. `package.json` (The Control Panel)
Node.js (a tool that runs JavaScript on your computer) reads `package.json` to know your project's settings and shortcut commands:

```json
{
  "name": "my-personal-website-monorepo",
  "private": true,
  "workspaces": ["apps/web"],
  "engines": { "node": ">=22" }
}
```

- `"private": true` tells npm: *"Never accidentally publish this personal site as a public library."*
- `"workspaces": ["apps/web"]` lets npm manage JavaScript packages in `apps/web` from the root folder.
- `"scripts"` defines shortcuts like `npm run dev` (start everything), `npm run build` (build the site), and `npm run check` (run type & build checks).

### 2. `.gitignore` (The Bouncer)
Folders like `node_modules/` (thousands of downloaded JS files) or `.venv/` (Python packages) are huge, and `.dev.vars` holds local passwords. Listing them in `.gitignore` tells Git: *"Leave these on my computer—never commit them to GitHub."*

---

## 1-Minute "Try It Yourself" Check

In your terminal inside this folder, list the root files and inspect `package.json`:

```bash
ls -la
cat package.json
```

Spot the `"workspaces"` line and the `"scripts"` list (`dev`, `dev:api`, `dev:web`, `build`, `check`). You now know how the whole monorepo is wired together at the top level!

---

## Next Up
In **Lesson 02**, we step inside `apps/api/` to learn **Python** and **`uv`** from scratch!
