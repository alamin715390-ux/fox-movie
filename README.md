# FOX Movie

A dark cinema movie, Bangla drama (নাটক), and streaming portal built with React, TypeScript, Vite, and Tailwind CSS — configured for instant GitHub and Vercel deployment.

## Features

- **Cinematic Hero & Neon Curve Divider**: Full-width theater backdrop, instant search bar, and category jump links.
- **Horizontal Netflix-Style Rows**: Smooth scrollable carousels for **Latest Posts**, **Movie**, **Drama / নাটক**, and ranked **Netflix** titles.
- **Universal Video Player**: Supports direct `.mp4` streams, YouTube links (`watch`, `youtu.be`, `embed`, `shorts`), and custom iframe embeds.
- **Search & Category Grids**: Instant search by title, actor, or category, plus full "View All" catalog grids.
- **Built-in Catalog Manager**: Add, edit, delete, or import Blogger posts in-browser, then export JSON to commit directly to GitHub.

## Deploy to Vercel via GitHub

1. Push this repository to your GitHub account.
2. Open [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
3. Vercel automatically detects **Vite** (`npm run build`, output directory `dist`) and uses `vercel.json` for clean client-side routes (`/watch/...`, `/category/...`, `/search`).
4. Click **Deploy**.

## Local Development

```bash
npm install
npm run dev
```

## Updating Your Permanent Catalog

Open **Manage Catalog** in the site header to add movies or dramas, then click **Copy Catalog JSON** or **Download JSON** and update `src/data/movies.ts` before pushing to GitHub. Vercel will automatically rebuild and publish your new posts.
