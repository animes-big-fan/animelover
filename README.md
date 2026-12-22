# RBX ANIME
A static personal anime and animation collection website.

## Deploy
1. Keep `index.html` and `data.json` in the repository root.
2. Open **Settings → Pages**.
3. Select **Deploy from a branch**, branch **main**, folder **/(root)**, then Save.
4. Site URL: https://animes-big-fan.github.io/animelover/

## Download posters to local files
The site checks `images/<title-slug>.jpg` first. If a local poster is missing, it tries AniList first and Jikan as a fallback. Public APIs can still rate-limit or become unavailable, so for reliable hosting download and commit the local poster files:

```powershell
py -m pip install requests
py download_posters.py
```

The script creates an `images/` folder and downloads posters for anime series and anime movies. It uses AniList first, then Jikan if needed, with retry delays for temporary errors and rate limits. Review any titles it reports as NOT FOUND; automated title matching is not perfect. Then upload/commit the entire `images/` folder to the repository root.

Western animation and live-action titles remain in their separate collection sections and are not queried through the anime poster API.


## RBX AI chat (Vercel deployment required)

The GitHub Pages site is static and cannot securely store an OpenAI API key or run the chat backend. Deploy this repository to Vercel to enable the `/api/chat` serverless function.

In Vercel → Project → Settings → Environment Variables, add:
- `OPENAI_API_KEY` — your secret OpenAI API key
- `RBX_CHAT_ACCESS_CODE` — a separate private passcode that you choose for access to the chat
- Optional: `OPENAI_MODEL` — defaults to `gpt-6.3-astra`

Apply variables to Production and redeploy. Do not commit API keys or passcodes to GitHub. The chat currently answers questions and can read the website collection; it does not yet perform write actions on the website.
