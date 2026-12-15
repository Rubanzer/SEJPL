# SEJPL plant dashboard: self-hosting

The same page as the Claude artifact, plus a small server function for the chat.

Contents
- index.html, data/, p/        the dashboard (p/ holds the source photos, one file per week)
- api/chat.js                  forwards chat questions to Claude with your API key

Deploy on Vercel
1. Put this folder in a Git repository (or run `vercel` inside it).
2. In the Vercel project settings, add the environment variable ANTHROPIC_API_KEY.
   Optional: ANTHROPIC_MODEL (default claude-sonnet-5-5).
3. Deploy. The page calls /api/chat; the key never reaches the browser.

Before sharing the link, put a login in front of it (Vercel Deployment Protection
or similar): the page holds the plant's production, sales and permit data, and
anyone who can open /api/chat can spend your API credit.

Google Drive links
data/links.json maps a source file name to its Google Drive link, e.g.
{"IMG-20251112-WA0181.jpg": "https://drive.google.com/file/d/..../view"}
When a file is listed there, its source panel shows "Open in Google Drive".
