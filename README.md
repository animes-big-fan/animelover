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


## RBX AI chat

The chat supports providers that expose the OpenAI-compatible **Chat Completions** API:
- OpenAI
- OpenRouter
- Groq
- Together AI
- Mistral
- DeepSeek (`https://api.deepseek.com`, default model `deepseek-flash`)
- Custom OpenAI-compatible endpoints

Open the chat widget, select a provider, enter the model ID and API key, confirm/edit the API base URL, then click **Save settings**. For a custom provider, enter its API base URL (for example, a URL ending in `/v1`); the site appends `/chat/completions`.

Each visitor supplies their own provider key. The key and provider settings are stored in that visitor's browser `sessionStorage`, not committed to this repository. Requests are sent directly from the browser to the selected provider, so the provider must allow browser CORS requests. Provider account credits, rate limits, model access and charges still apply.

**Limitations and security:** this is not literally every API. APIs that do not support the OpenAI-compatible Chat Completions request/response format need a dedicated adapter. Because requests run in the browser, the visitor's own key is visible to that visitor and to browser developer tools/network inspection; only enter keys on a site you trust. For a shared site-wide secret, use a server-side proxy (such as the included `api/chat.js`) and store secrets as deployment environment variables, never in Git.
