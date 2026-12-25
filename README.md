# mise

mise is your everyday cookbook. It is a self-hosted web app: save recipes from anywhere, plan meals, cook step by step and build shopping lists.

## Features

- Save a recipe from a website link, a video link, a public Instagram post or reel, pasted text, a photo, screenshot or PDF of a page. Voice notes are transcribed on the machine. For Instagram, mise reads the caption text and photo from the public embed page. Instagram share links (instagram.com/share/...) work too; mise follows them to the post or reel. When a reel or TikTok caption has no recipe, mise listens to the video and reads the spoken words. Private Instagram posts need the caption pasted on the Paste text tab or in the Video tab caption box. On the Import page you can also press **Paste from clipboard** or paste a screenshot with Ctrl+V on the Photo tab.
- Find recipes on the web by name, category, ingredient, meal, diet or similar recipe. Import a result in one tap.
- Browse a starter catalog on Discover. Search and filter your own recipes.
- Cookbooks, a weekly meal plan, a pantry list and a shopping list with prices.
- Cook mode with steps, timers and serving scaling.
- Private accounts with optional two-factor sign-in. Share a recipe, cookbook or meal plan with a link.
- Admin and user roles. The admin creates and removes people, and each person gets their own kitchen.
- Shared recipes. Recipes you add show for everyone on the server. Tick **Keep this recipe private** in the editor to hide one, or change it on the recipe page. Other people can cook a shared recipe, plan it and add it to their lists. Only the owner can edit or remove it.
- Find recipes by website. Type a site name like `allrecipes`, `bbc good food` or `thecookierookie.com` in the search box, or tap a recipe website chip. Mise reads the site's public sitemap (the page list it gives search engines) and lists the recipes from that site in pages of 48, with a “Show more recipes” button. Add a dish to narrow the list, like `thecookierookie.com chicken`. Meal, diet, method, time and other Find choices also filter the site's recipe names. If a site has no readable sitemap, mise falls back to a web search.
- Save your favourite recipe websites. Press **Save site** on a site list to add it to **My sites**. When you open a saved site later, mise marks recipes added since your last visit with a “New” tag and shows how many are new. Press **Mark as seen** to clear them.
- Import from blocked sites in one click. The `extension` folder has a small Chrome, Edge, Brave and Firefox extension: open a recipe page, press **Send to mise**, and the page text opens ready to review in mise. See `extension/README.md`. On a phone, install mise as an app and use the system Share menu: choose mise and the shared link opens on the Import page.
- If a site blocks automatic reading, mise retries with link-preview and plain-client headers, then checks an archived copy and a plain-text reader copy before it asks for the bookmarklet or pasted text.
- mise warns when a recipe you import looks the same as one already in your kitchen, by link or by title, and links to the saved copy.
- Cookbooks from other people. The Cookbooks page shows cookbooks that other people on this server have made. Press **Add to my shelf** to keep one as your own cookbook and browse it. Each recipe you like has a **Save to my kitchen** button, which makes your own copy and links it in the cookbook. A shared recipe page has the same button.
- Published cookbooks from cooks and bakers around the world. The Cookbooks page has a **Published cookbooks** section with recipe collections read from cooks' own sites and BBC Food. It covers many cuisines and kinds of food, such as Mexican, Chinese, Korean, Thai, Indian, Greek, Italian, French, BBQ, baking, bread and plant-based cooking. Open a cookbook to look at its recipes. Open a recipe to read its ingredients and method, then press **Save to my kitchen** to keep your own copy. Nothing is saved until you choose it.
- Add a published cookbook to your shelf. Press **Add to my shelf** on a published cookbook card or page. mise makes a cookbook copy with the source marked. Recipes you save from it join that copy, and the rest of the published list stays there to look at.
- Follow published cookbooks and see new recipes. Press **Follow** on a published cookbook. When you open it again after a new recipe appears on the source site, mise marks new recipes with a **New** tag and shows how many are new. Press **Mark as seen** to clear them. The count also shows on the cookbook card.
- Search all published cookbooks at once. Type a dish or ingredient in the search box above the published cookbooks. Tick **Not in my kitchen yet** to hide recipes you already saved. The same filter is on each published cookbook page. Inside a cookbook, the search box and **Not in my kitchen yet** look through every recipe in that cookbook, not only the page you see.
- Filter author cookbooks by type of food. The published cookbooks section has a **Filter by type of food** list, with choices such as Mexican, Chinese, Korean, Indian, Italian, Greek, BBQ or baking.
- Filter recipes and refresh an author cookbook. Inside a published cookbook, pick a type of food such as Breakfast, Lunch, Dinner, Desserts, Baking, Bread, Soups, Salads, Pasta, Seafood, BBQ, Chicken, Vegetarian, Snacks or Drinks. A recipe uses its title and source category first to pick a type, so a drink or a taco is not named a dessert just because its description says sweet. Press **Refresh recipes** to read the source again and show the next set of recipes. Your own copy of a published cookbook has the same **Refresh recipes** button.
- Built-in Simple Recipes cookbook. The published cookbooks include **Simple Recipes** from mise kitchen. It has 101 easy recipes across every type of food. Every type has at least 4 choices, **Lunch** and **Sides** have 6 each, and **Dinner** and **Main dishes** have 16 each. Every recipe has a short ingredient list and clear steps, a photo and a rough cost in US dollars per serving. These recipes open and save like other published recipes.
- Plan and shop from a cookbook. In the recipe preview, press **Add to shopping list** or **Add to meal plan**. mise saves the recipe to your kitchen first if it is not there yet. On a cookbook page, press **Plan a week** to fill several days of one meal from the cookbook, or from the food type and search you picked. In the **Plan a week** box, tick **Shuffle the picks** for other recipes, and tick **Also add the ingredients to my shopping list** to put the whole week on your list. The message after planning shows the rough cost for the week.
- Cook with my pantry. On **Simple Recipes** or any other published cookbook, press **Cook with my pantry**. mise shows every recipe with the ingredients you already have and the items you still need. Simple Recipes check every recipe. Other cookbooks check the recipes you saved from them to your kitchen. On **My recipes**, press **Cook with my pantry** to check every recipe in your kitchen. Keep your pantry list on the Shopping page.
- Quick filters and sort for Simple Recipes. Use the chips **Under 30 minutes**, **Under $2 a serving**, **Vegetarian** and **One pan** to narrow the list. Sort by **Fastest first** or **Cheapest first**. The food type and search filters work with them.
- Pick a recipe for tonight. On Simple Recipes, press **What should I cook tonight?** to open one random Dinner or Main dish in the preview. If you picked a food type, mise picks from that type instead.
- Scale servings in the preview. Use the − and + buttons beside **Serves** to change the servings. The ingredient amounts, the rough total cost and **Add to shopping list** use the new number. **Add to meal plan** uses it too.
- Combine same items on the shopping list. When two rows name the same item, press **Combine same items** to add their amounts into one line. Units that measure the same thing convert first, such as cups and spoons, or grams and pounds. Prices add up too.
- Stores and prices. In **Settings → Stores & prices**, enter your ZIP code and pick the stores you shop at. The shopping list shows prices from the store you picked. Press **Update prices** on the shopping list to fill prices from the products you picked for that store. With Kroger keys (`KROGER_CLIENT_ID` and `KROGER_CLIENT_SECRET`) on the server, mise finds Kroger stores near your ZIP and reads live prices.
- Pick ingredients from a store. In the recipe editor, press **Pick from a store** to search a store and add a product as an ingredient. The recipe keeps the exact product, brand, size and price. The shopping list shows the store pick so you know what to buy. Shared links leave store picks out.
- Metric units in previews. When your units are set to metric, recipe previews show spoons and cups as millilitres and grams. Change the choice in Settings.
- Simple Recipes work offline. After the first visit, the app keeps the Simple Recipes list and photos on your device. You can open the list and read every recipe without a connection. Saving, planning and shopping still need the server.
- Source health check runs every day. mise checks each cookbook source in the background and shows **Source is down** on a cookbook card or page when the last check failed. The result is kept with the cookbook cache. Set `MISE_HEALTH_SCHEDULE=off` to turn the daily check off.
- New recipes from cookbooks you follow. When a followed cookbook gets new recipes, the Home page shows a card with the new count and a link to the cookbook.
- Cookbook photos for letter-tile cookbooks. Smitten Kitchen and The Perfect Loaf now show a photo from each post. Ottolenghi and King Arthur keep the photo they showed in the preview, so it still appears in the list later.
- Last good cookbook lists stay on disk. mise saves each published cookbook list in `published-cache.json` next to the app data. If a source site is down, the cookbook still opens with the last saved list and says when it was saved.
- Cookbook source health check. In Settings, an admin can press **Check cookbook sources** to test every source and see which one fails. Run the same check from a terminal with `npm run check:cookbooks`. GitHub also runs it every week with `.github/workflows/cookbook-health.yml`, together with `npm run check:simple`. That check tests that every Simple recipe has ingredients, steps, a photo, a cost and a unique slug.
- Preview recipes before saving, everywhere. Web Find results, published cookbooks and shared community recipes open in the same preview box with ingredients and method. If a site blocks reading, use **Use pasted text instead** inside the preview and save without leaving the box.
- Import several links at once. Paste one link per line on the Website link tab, and mise reads them one by one. Review and save each recipe from the link list. Pick a cookbook, or choose **New cookbook from these links**, to put every recipe you save from the list into that cookbook.
- Import anywhere you are. On a phone, press **Take a photo** on the Photo tab to use the camera. mise keeps your import draft and editor edits on the device across a reload or an accidental close until you save or press **Start over**.
- Recipe photos from web, video and Instagram imports are copied into your own storage, so they still show when the source page changes. The bookmarklet and browser extension also keep the source page link, and the Paste text tab has an optional page link box.
- Spoken recipes from more video pages. mise also listens to longer clips and stream links (.m3u8), and reads spoken ingredient lists with number words like “two cups”.
- Saved sites show new recipes even when a site lists no date for them: mise compares the page list with the links seen at your last **Mark as seen** press.
- Link reads stay on the public web. mise checks every link and redirect, including local names, IPv6 and private addresses, so a shared server cannot be asked to read its own network.
- Choose how blocked sites are read. In Settings you can use the public plain-text reader, turn it off, or give mise the address of your own reader.
- The browser extension also builds for Firefox with `npm run build:firefox`. See `extension/README.md`.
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

To use the Unraid template instead, run this in the Unraid terminal. It saves the template so it appears in the Add Container list:

```sh
mkdir -p /boot/config/plugins/dockerMan/templates-user && wget -O /boot/config/plugins/dockerMan/templates-user/my-mise.xml https://raw.githubusercontent.com/DaPrKid/mise/main/templates/mise.xml
```

Then remove the old container if you made one with `docker run` (`docker rm -f mise`; your data in appdata stays), open Docker → Add Container, pick **mise** under **User templates**, keep Appdata at `/mnt/user/appdata/mise` and click Apply. Unraid 6.10 and later have no field for pasting a template URL. The template file in the terminal is the way.

Change the first `3000` in `-p 3000:3000` if port 3000 is in use. The container pulls without login when the GHCR package is public. If the pull is denied, set the package visibility to public in the package settings, or run `docker login ghcr.io` with a token that has the `read:packages` scope.

GitHub Actions builds the image on each push to `main` and publishes `ghcr.io/daprkid/mise:latest`. The workflow is `.github/workflows/publish.yml`.

### Automatic updates

A running container keeps the image it started with. Something on the server must pull the new `latest` image and start a new container. Pick one of these ways.

**Unraid plugin (best when the container comes from the template)**

1. Make sure mise is managed by the Unraid template from the section above. Unraid update tools skip containers that were started with a plain `docker run` command. Save the template to `/boot/config/plugins/dockerMan/templates-user/my-mise.xml`, then Docker → Add Container → Template → User templates → mise → Apply.
2. Open the Apps tab and install **Auto Update Applications** (by Andrew Zawadzki).
3. Open Plugins → Auto Update Applications. Tick mise and choose a schedule. You can also delay updates by some days.

**Watchtower (works with the one-line `docker run` command too)**

```sh
docker run -d --name watchtower --restart unless-stopped \
  -v /var/run/docker.sock:/var/run/docker.sock \
  containrrr/watchtower --cleanup --interval 3600 mise
```

Watchtower checks the `mise` container every hour. When a new `ghcr.io/daprkid/mise:latest` image exists, it pulls it, starts a new mise container with the same ports, volumes and settings, and removes the old image. Your data in `/data` stays. If the GHCR package is private, log in to `ghcr.io` first and add `-v /root/.docker/config.json:/config.json:ro` to the Watchtower command.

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
| `KROGER_CLIENT_ID` | empty | Optional Kroger API client ID for store search and live prices |
| `KROGER_CLIENT_SECRET` | empty | Optional Kroger API client secret for store search and live prices |
| `KROGER_SCOPE` | `product.compact` | Optional Kroger token scope |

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
