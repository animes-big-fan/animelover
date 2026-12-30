<sub>

# RBX ANIME

A personal collection website for anime, animation, and live-action titles.

**Website:** https://animes-big-fan.github.io/animelover/

## Deploy

1. Keep `index.html` and `data.json` in the repository root.
2. In **Settings → Pages**, select **Deploy from a branch**.
3. Choose **main** and **/(root)**, then save.

## Posters

Run `py -m pip install requests`, then `py download_posters.py`.

The script downloads anime posters into `images/`. Review missing or incorrect matches, then commit the folder. It uses AniList and Jikan; either service may rate-limit requests.

## RBX AI Chat

Supports OpenAI-compatible Chat Completions APIs, including OpenAI, OpenRouter, Groq, Together AI, Mistral, DeepSeek, and custom endpoints.

Choose a provider, enter its model ID and API key, check the API URL, then save. Custom API URLs should normally end in `/v1`.

**Security:** Keys are stored in the visitor's browser `sessionStorage` and sent directly to the selected provider. They are visible to that visitor through browser tools. Never commit private API keys. Providers may require browser CORS support, and their usage fees and limits still apply.

</sub>
