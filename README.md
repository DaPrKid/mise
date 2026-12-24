# mise

mise is your everyday cookbook. It is a self-hosted web app: save recipes from anywhere, plan meals, cook step by step and build shopping lists.

## Features

- Save a recipe from a website link, a video link, pasted text or a photo of a page. Voice notes are transcribed on the machine.
- Find recipes on the web by name, category, ingredient, meal, diet or similar recipe. Import a result in one tap.
- Browse a starter catalog on Discover. Search and filter your own recipes.
- Cookbooks, a weekly meal plan, a pantry list and a shopping list with prices.
- Cook mode with steps, timers and serving scaling.
- Private accounts with optional two-factor sign-in. Share a recipe, cookbook or meal plan with a link.
- Admin and user roles. The admin creates and removes people, and each person gets their own kitchen.
- Shared recipes. Recipes you add show for everyone on the server. Tick **Keep this recipe private** in the editor to hide one, or change it on the recipe page. Other people can cook a shared recipe, plan it and add it to their lists. Only the owner can edit or remove it.
- Find recipes by website. Type a site name like `allrecipes` or `bbc good food` in the search box, or tap a recipe website chip. You can also type a dish and a site, like `allrecipes chicken`.
- Install it on a phone as an app. Saved recipes and the last state work offline for reading.

## Run with Docker

```sh
docker run -d \
  --name mise \
  -p 3000:3000 \
  -v /mnt/user/appdata/mise:/data \
  -e PUID=99 -e PGID=100 \
  --restart unless-stopped \
  ghcr.io/daprkid/mise:latest
```

Open `http://your-server-ip:3000` and create the admin account. This is the first account on the server, so it becomes the admin. After that, open **People** in the sidebar to add or remove users. New people cannot sign up on their own.

### Docker Compose

```sh
docker compose up -d
```

The included `docker-compose.yml` builds the image locally and keeps data in the named volume `mise-data`.

### Unraid

Run one command in the Unraid terminal:

```sh
docker run -d --name mise --restart unless-stopped -p 3000:3000 \
  -v /mnt/user/appdata/mise:/data -e PUID=99 -e PGID=100 \
  ghcr.io/daprkid/mise:latest
```

Or go to the Docker tab, click Add Container and paste the template URL: `https://raw.githubusercontent.com/DaPrKid/mise/main/templates/mise.xml`. Keep Appdata at `/mnt/user/appdata/mise` and click Apply.

Change the first `3000` in `-p 3000:3000` if port 3000 is in use. The container pulls without login when the GHCR package is public. If the pull is denied, set the package visibility to public in the package settings, or run `docker login ghcr.io` with a token that has the `read:packages` scope.

GitHub Actions builds the image on each push to `main` and publishes `ghcr.io/daprkid/mise:latest`. The workflow is `.github/workflows/publish.yml`.

## Data

All state lives in `/data`:

- `db.json`: accounts, recipes, cookbooks, meal plans and shopping lists
- `uploads/`: imported photos and files
- `models/`: speech model for voice import
- `ocr-cache/`: text data for photo import

Back up the appdata folder to keep your kitchen safe.

At first start the app needs internet access for web recipe search, web fonts, the photo text data and the speech model (about 45 MB, downloaded on first voice import). After that, copying recipes and reading still work offline.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port inside the container |
| `DATA_FILE` | `/data/db.json` | Data file. Uploads and caches sit in the same folder. |
| `PUID` / `PGID` | `99` / `100` | User and group ID the app runs as (Unraid `nobody` / `users`) |
| `BRAVE_SEARCH_API_KEY` | empty | Optional key for Brave Search in Find recipes |
| `SERPER_API_KEY` | empty | Optional key for Google through Serper in Find recipes |
| `TAVILY_API_KEY` | empty | Optional key for Tavily in Find recipes |
| `SEARXNG_URL` | `https://searxng.world` | SearXNG base URL for keyless search |
| `OCR_CACHE_DIR` | `<data folder>/ocr-cache` | Folder for photo text data |

Find recipes tries the optional keys first, then SearXNG. If SearXNG fails, it reads Bing results.

## Development

```sh
npm ci
npm run build
npm start
```

The server serves `dist/` and the API on port 3000. Set `DATA_FILE` to use another data folder. Use Node 24. The Dockerfile builds the client in a first stage and ships only the runtime files.

## License

MIT
