#!/usr/bin/env python3
"""Download local anime posters for RBX ANIME using Jikan (MyAnimeList data).
Run: py -m pip install requests && py download_posters.py
"""
import json, re, time
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "images"
OUT.mkdir(exist_ok=True)
DATA = json.loads((ROOT / "data.json").read_text(encoding="utf-8"))
HEADERS = {"User-Agent": "RBX-ANIME-Poster-Downloader/1.0"}
ALIASES = {
    "The Fragrant Flower Blooms with Dignity": "Kaoru Hana wa Rin to Saku",
    "Smoking Behind the Supermarket with You": "Super no Ura de Yani Suu Futari",
    "Solo Leaving": "Solo Leveling",
    "Fool Night 2026": "Fool Night",
}
def slug(title):
    import unicodedata
    value = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode().lower()
    return re.sub(r"(^-|-$)", "", re.sub(r"[^a-z0-9]+", "-", value))
def find_image(title):
    for query in [title, ALIASES.get(title)]:
        if not query:
            continue
        for attempt in range(4):
            try:
                response = requests.get("https://api.jikan.moe/v4/anime",
                    params={"q": query, "limit": 10}, headers=HEADERS, timeout=25)
                if response.status_code == 429:
                    time.sleep(3 + attempt * 2)
                    continue
                response.raise_for_status()
                results = response.json().get("data", [])
                norm = lambda s: re.sub(r"[^a-z0-9]", "", (s or "").lower())
                exact = next((x for x in results if any(norm(x.get(k)) == norm(query)
                    for k in ("title", "title_english", "title_japanese"))), None)
                chosen = exact or (results[0] if results else None)
                if chosen:
                    return (chosen.get("images", {}).get("jpg", {}).get("large_image_url")
                            or chosen.get("images", {}).get("jpg", {}).get("image_url"))
                break
            except requests.RequestException as exc:
                print("  API error:", exc)
                time.sleep(2 + attempt * 2)
        time.sleep(1.3)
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
        response = requests.get(url, headers=HEADERS, timeout=35)
        response.raise_for_status()
        if not response.headers.get("Content-Type", "").startswith("image/"):
            raise ValueError("URL did not return an image")
        destination.write_bytes(response.content)
        ok += 1
        print("  Saved:", destination.name)
    except Exception as exc:
        failed.append(title)
        print("  Download failed:", exc)
    time.sleep(1.2)

print(f"\\nFinished: {ok}/{len(titles)} posters available in images/.")
if failed:
    print("Need manual image/alias review for:")
    for title in failed:
        print(" -", title)
print("Commit the images/ folder to GitHub after checking the files.")
