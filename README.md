# SEJPL plant dashboard: self-hosting

The same page as the Claude artifact, plus a small server function for the chat.

Contents
- index.html, data/, p/        the dashboard (p/ holds the source photos, one file per week)
- api/chat.js                  forwards chat questions to Claude with your API key

Deploy on Vercel
1. Put this folder in a Git repository (or run `vercel` inside it).
2. In the Vercel project settings, add the environment variable ANTHROPIC_API_KEY.
   If the key works across workspaces (the Console says so when you create it), also add
   ANTHROPIC_WORKSPACE_ID (starts with wrkspc_). A key created for one workspace doesn't need it.
   Optional: ANTHROPIC_MODEL (default claude-sonnet-5-5).
3. Deploy. The page calls /api/chat; the key never reaches the browser.

Before sharing the link, put a login in front of it (Vercel Deployment Protection
or similar): the page holds the plant's production, sales and permit data, and
anyone who can open /api/chat can spend your API credit.

Google Drive links
data/links.json maps a source file name to its Google Drive link, e.g.
{"IMG-20251112-WA0181.jpg": "https://drive.google.com/file/d/..../view"}
When a file is listed there, its source panel shows "Open in Google Drive".

Source
- src/        the page in pieces; run `sh src/build.sh` to rebuild index.html
- pipeline/   the Python that turned the WhatsApp exports into data/ (name cleaning in clean.py and build_hub.py; PLC analysis in pipeline/plc/). Paths inside point to the working machine they were run on.
