# TechCykel · Phase A

**First check** — On desktop, look for the business introduction above **Evaluate equipment** on the left and **Request a pickup** on the right. On a phone, the pickup form comes right after the introduction. Check the address and service area below these panels. The form for data and document destruction is near the footer. The existing n8n inventory workflow remains separate.

## 1 · Open the site on Windows

1. Right-click the downloaded ZIP, choose **Extract All**, and open the folder that contains this guide and `index.html`.
2. Click the File Explorer address bar, type `cmd` and press Enter. A Command Prompt opens in this folder. If you see only a `>` under "Welcome to Node.js", close that window and use the folder address bar.
3. Run `node preview.mjs`. Leave the window open. No package installation, account connection or API key is needed.
4. Open [the local homepage](http://127.0.0.1:8888/) in Chrome or Edge. Choose **Open evaluator** to go directly to the local equipment page. This address works on the same PC only. The service forms cannot submit from this local preview.

## 2 · Try one completed evaluation

1. Select **iPad mini A1432** and **Identify equipment**.
2. For this example choose **Fully working**, **Good · minor wear**, **16 GB**, **No visible damage**, **No lock or restriction** and **Cleared or removed**.
3. Check the model confirmation box. Click **Evaluate equipment**. Under Resale, open **3 completed sales**.

On December 20, 2026, the example showed **$30–$38** in gross U.S. sale prices. These are historical comparisons. Fees and shipping can reduce what you keep. Review date limits can change or remove the estimate as sales age.

Now choose **Edit details** and set storage to **Not sure**. Re-evaluate. The range should disappear. You can also use `tests/fixtures/label.jpg` instead of typing a model. It is a synthetic label without a serial number. The English reader needs legible printed text. For a real test, cover serial numbers, asset tags, barcodes and names first.

**Pause here when you see the result.** Press Ctrl+C in the Command Prompt to stop the server. If you want help, report the step and the message on screen. Never send passwords or keys.

## 3 · Put the changes in your existing GitHub Desktop project

If the phase-a branch has already been saved on GitHub, use **Current Branch → phase-a → Fetch origin → Pull origin** (if available) in GitHub Desktop. Skip the manual file copy. If the connector still needs repository access, keep this ZIP as a backup. The manual option below works from a clean clone.

1. In GitHub Desktop select `mshuaib77/techcykel-site` and click **Clone**. If it is already cloned, select it and fetch the latest changes. Start with a clean working tree on the production branch.
2. Click **Current Branch → New Branch**, enter `phase-a`, create it from the current production branch and check that **Current Branch** now says `phase-a`. Choose **Repository → Show in Explorer**.
3. From the extracted folder copy only the items below into the clone, alongside the existing `index.html`. If the homepage has changed since the export, merge those changes in VS Code before replacing it. If a new file such as `netlify.toml` already exists, preserve any newer settings. Leave `.git` alone.
4. Choose **Repository → Open in Visual Studio Code** if desired. Test from the clone with `node --test` and `node preview.mjs`. Check both forms, the equipment sample and the service pages.
5. Review the changed files in GitHub Desktop, then commit on `phase-a`. Keep the main branch unchanged during the pilot. The next milestone is a limited Netlify test on your phone.

| Copy | Contents |
| --- | --- |
| Changed file | `index.html` |
| New folders | `assets`, `equipment-evaluation`, `lib`, `netlify`, `tests`, `workflow` |
| New files | `.gitignore`, `build.mjs`, `preview.mjs`, `netlify.toml`, `START-HERE.md`, `PILOT.md` |

This ZIP is a complete project snapshot. Other original pages, the redirects, sitemap and images are included for the local test. They can stay as they are in the existing repository. Never copy the generated `dist` or `.netlify` folders or a secrets file into GitHub.

**Next guide** — Open [PILOT.md](PILOT.md) for the Netlify preview and acceptance checklist. The old SEO checklist applies only at public release.
