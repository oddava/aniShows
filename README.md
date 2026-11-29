<p align="center">
  <img src="frontend/public/anishows-icon-192.png" alt="AniShows" width="80">
</p>

<h1 align="center">AniShows</h1>

<p align="center">
  Track what you watch, see what airs tonight, and talk about it.<br>
  <a href="https://anishows.com"><strong>anishows.com</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/home.webp" alt="AniShows home page" width="900">
</p>

## Features

- **Your list, your progress.** Track status, episode progress, rewatches and favorites.
- **Airing schedule in your time zone.** See what's on this week, with your own shows first.
- **Rate episodes, not just shows.** Per-episode scores alongside spoiler-aware reviews.
- **Bring your list.** One-click import from MyAnimeList and AniList; export to JSON or MAL XML anytime.
- **Community.** Profiles, follows, activity feeds, stats and live forums.
- **Notifications.** In-app, email and web push. Installable as a PWA.

## Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/anime.webp" alt="Anime page"></td>
    <td><img src="docs/screenshots/schedule.webp" alt="Airing schedule"></td>
  </tr>
  <tr>
    <td align="center">Anime page</td>
    <td align="center">Airing schedule</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/browse.webp" alt="Browse"></td>
  </tr>
  <tr>
    <td colspan="2" align="center">Browse</td>
  </tr>
</table>

## Stack

Django · DRF · Channels · Celery · PostgreSQL · Redis · React · Vite · TanStack Query · Tailwind

Catalog data comes from AniList, seeded by the Anime Offline Database.

## Run locally

```bash
cp .env.example .env
make build
make up
make superuser
```

Open <http://localhost:5173>. API docs are at `/api/docs/`.

```bash
make test    # backend tests
make lint    # ruff
```

More in [`docs/`](docs): [admin](docs/admin.md), [backups](docs/backups.md), [Celery](docs/celery.md), [benchmarks](docs/api-benchmarking.md), [scaling](docs/scaling/100k-production-plan.md).

## Contributing

Issues and pull requests are welcome.

## License

[MIT](LICENSE)
