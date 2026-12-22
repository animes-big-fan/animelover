# RBX ANIME

A lightweight static anime collection website.

## Deploy with GitHub Pages
1. Create a public GitHub repository named `animelover` under your account.
2. Upload `index.html` and `data.json` to the repository root (not inside another folder).
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Choose branch **main** and folder **/(root)**, then Save.
6. Your site will appear at `https://animes-big-fan.github.io/animelover/`.

Poster images are fetched from the public Jikan API at page load. The site itself remains static and lightweight. Poster lookup depends on the public API and internet availability; some titles may need a manually selected image later.

## Updating your list
Edit `data.json` and commit the change. The site reads its lists directly from that file.
