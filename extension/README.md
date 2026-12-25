# Send to mise browser extension

Use this extension when a recipe site blocks mise from reading the page on the server. The extension reads the page in your own browser and opens mise with the recipe text ready to review.

## Install in Chrome, Edge or Brave

1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode**.
3. Press **Load unpacked** and pick this `extension` folder.
4. Pin **Send to mise** to your toolbar.

## Install in Firefox

Firefox needs a different manifest file. Build a Firefox copy first:

1. Run `npm run build:firefox` in the project folder. It writes `extension-firefox/` with `manifest.json`, `popup.html` and `popup.js`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Press **Load Temporary Add-on** and pick `extension-firefox/manifest.json`.
4. Pin **Send to mise** to your toolbar.

A temporary add-on stays only until Firefox restarts. To keep the extension after a restart, sign it and install the signed add-on.

## Use it

1. Open a recipe page.
2. Click **Send to mise**.
3. Enter your mise address once, like `http://192.168.1.20:3000`, and press **Send this page to mise**.
4. A new tab opens in mise with the recipe draft. Check it and press **Save recipe**.

The extension needs access to the open tab only when you press its button. It does not collect or send data anywhere except your own mise address.
