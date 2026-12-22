#!/usr/bin/env python3
"""Download local anime posters for RBX ANIME.

Uses AniList first and Jikan as a fallback. Saves images locally so the
website does not need to call a poster API every time a visitor opens it.

Run:
  py -m pip install requests
  py download_posters.py
"""
import json
import re
import time
import unicodedata
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "images"
OUT.mkdir(exist_ok=True)
DATA = json.loads((ROOT / "data.json").read_text(encoding="utf-8"))
SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "RBX-ANIME-Poster-Downloader/2.0"})
ALIASES = {
    "The Fragrant Flower Blooms with Dignity": "Kaoru Hana wa Rin to Saku",
    "Smoking Behind the Supermarket with You": "Super no Ura de Yani Suu Futari",
    "Solo Leaving": "Solo Leveling",
    "Fool Night 2026": "Fool Night",
}
ANILIST_QUERY = """
query ($search: String) {
  Media(search: $search, type: ANIME) {
    id
    title { romaji english native }
    coverImage { extraLarge large }
  }
}
"""

def slug(title):
    value = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode().lower()
    return re.sub(r"(^-|-$)", "", re.sub(r"[^a-z0-9]+", "-", value))

def normalized(value):
    return re.sub(r"[^a-z0-9]", "", (value or "").lower())

def get_anilist_image(query):
    response = SESSION.post(
        "https://graphql.anilist.co",
        json={"query": ANILIST_QUERY, "variables": {"search": query}},
        timeout=(10, 25),
    )
    if response.status_code == 429:
        reset = response.headers.get("X-RateLimit-Reset")
        wait = max(5, int(reset) - int(time.time())) if reset and reset.isdigit() else 60
        raise requests.HTTPError(f"AniList rate limited; retry after {wait}s", response=response)
    response.raise_for_status()
    payload = response.json()
    if payload.get("errors"):
        raise RuntimeError(payload["errors"][0].get("message", "AniList GraphQL error"))
    media = payload.get("data", {}).get("Media")
    if not media:
        return None
    titles = media.get("title") or {}
    names = [titles.get("romaji"), titles.get("english"), titles.get("native")]
    if not any(normalized(name) == normalized(query) for name in names if name):
        # Search results can be approximate; do not silently use an unrelated poster.
        return None
    cover = media.get("coverImage") or {}
    return cover.get("extraLarge") or cover.get("large")

def get_jikan_image(query):
    response = SESSION.get(
        "https://api.jikan.moe/v4/anime",
        params={"q": query, "limit": 10},
        timeout=(10, 25),
    )
    if response.status_code == 429:
        raise requests.HTTPError("Jikan rate limit (429)", response=response)
    response.raise_for_status()
    results = response.json().get("data", [])
    exact = next(
        (item for item in results
         if any(normalized(item.get(key)) == normalized(query)
                for key in ("title", "title_english", "title_japanese"))),
        None,
    )
    chosen = exact or (results[0] if results else None)
    if not chosen:
        return None
    images = chosen.get("images", {}).get("jpg", {})
    return images.get("large_image_url") or images.get("image_url")

def find_image(title):
    queries = [title]
    alias = ALIASES.get(title)
    if alias and alias not in queries:
        queries.append(alias)

    for query in queries:
        # AniList is the primary source. Respect its reset window when rate-limited.
        for attempt in range(3):
            try:
                url = get_anilist_image(query)
                if url:
                    return url
                break
            except Exception as exc:
                print(f"  AniList attempt {attempt + 1}: {exc}")
                if isinstance(exc, requests.HTTPError) and exc.response is not None and exc.response.status_code == 429:
                    reset = exc.response.headers.get("X-RateLimit-Reset")
                    wait = max(5, int(reset) - int(time.time())) if reset and reset.isdigit() else 60
                else:
                    wait = min(20, 3 * (attempt + 1))
                if attempt < 2:
                    time.sleep(wait)

        # Jikan is a secondary provider, not a guaranteed service.
        for attempt in range(2):
            try:
                url = get_jikan_image(query)
                if url:
                    return url
                break
            except Exception as exc:
                print(f"  Jikan attempt {attempt + 1}: {exc}")
                if attempt == 0:
                    time.sleep(5)
        time.sleep(2.5)
    return None

titles = []
for key in ("watchedAnime", "watchedAnimeMovies", "animeToWatch", "animeDiscussed"):
    titles.extend(DATA.get(key, []))
titles = list(dict.fromkeys(titles))
ok, failed = 0, []

for index, title in enumerate(titles, 1):
    destination = OUT / (slug(title) + ".jpg")
    if destination.exists() and destination.stat().st_size > 2048:
        print(f"[{index}/{len(titles)}] Exists: {title}")
        ok += 1
        continue

    print(f"[{index}/{len(titles)}] Searching: {title}")
    url = find_image(title)
    if not url:
        failed.append(title)
        print("  NOT FOUND")
        continue

    try:
        response = SESSION.get(url, timeout=(10, 35))
        response.raise_for_status()
        if not response.headers.get("Content-Type", "").lower().startswith("image/"):
            raise ValueError("Image host did not return an image")
        if len(response.content) < 2048:
            raise ValueError("Image response is unexpectedly small")
        destination.write_bytes(response.content)
        ok += 1
        print("  Saved:", destination.name)
    except Exception as exc:
        failed.append(title)
        print("  Download failed:", exc)

    # Keep requests slow to avoid provider burst limits.
    time.sleep(3)

print(f"\nFinished: {ok}/{len(titles)} posters available in images/.")
if failed:
    print("Still need manual review:")
    for title in failed:
        print(" -", title)
print("Commit the images/ folder to GitHub after checking the files.")
