# TechCykel · Private pilot

## What works

The existing HTML site uses a revised homepage, a separate `/equipment-evaluation/` page, plain JavaScript, on-device English OCR and a Netlify Function at `/evaluate`. One shared source, `lib/evaluation.mjs`, implements the model checks, follow-up fields, evidence rules and recommended actions. The initial model examples include Apple A1432, Dell PowerConnect 5524/5524P, N2024, PowerEdge R710/R720, OptiPlex 3090 Micro, ASUS VP239H-P, ThinkPad W530 and Yealink T58A. Other devices can be entered manually. The category determines which questions appear.

The hosted private visual preview runs the same rules inside the browser. It shows both original service forms for testing. The preview checks entries locally and links to TechCykel for real service requests. In this source package the browser uses the real server endpoint and retains the original Netlify service forms. Evaluation has no account, persistent inventory database or automatic spreadsheet writes. Feedback opens an email draft. Only the tester can send it.

## Homepage check

Check the introduction and evaluation card on the left and the full pickup form on the right. On phones, the introduction comes first, then pickup, then evaluation. Verify the drop-off address, pickup coverage and phone number below.

Choose **Open evaluator**. The local preview opens the equipment form directly. A gated preview requires an invitation code. When submissions are disabled or the service is unavailable, the page shows a labeled historical example and a link back to the pickup form.

## Test the existing Netlify project

1. Confirm the production branch in the existing Netlify project. Keep `phase-a` separate. Confirm Deploy Previews are enabled for the repository before opening a pull request. Check who can see this repository and its previews.
2. In the Netlify project's environment variables, add `BETA_ACCESS_SECRET` for **Deploy Previews**, available to Functions. Use a separate long random test code of 12–128 printable characters, ideally at least 24. Keep it in a password manager. Give only this code to invited testers through a private channel. Leave `EVALUATION_MODE` unset for on-device photo reading.
3. Publish the `phase-a` branch in GitHub Desktop and open a pull request targeting the production branch. Leave it unmerged. Use the Deploy Preview for this pull request. Trigger a new preview build after changing environment variables.
4. The included `netlify.toml` runs `node build.mjs` and publishes only `dist`. Functions live in `netlify/functions`. Confirm the Netlify base directory points to the repository root, form detection is enabled and the deploy log lists `evaluate`. Never drag the source ZIP into Netlify as a static site. It contains developer files and needs a function build.
5. Open `/evaluate` on the preview domain. Expect `ready` and `gate` to be true, `vision` false. A missing code must fail on POST. A wrong code must be rejected. With the correct code, try the example in [START-HERE.md](START-HERE.md) on both phone and desktop.

**Access boundary.** The shared code limits evaluation requests. Anyone with a preview URL may see the HTML and static files unless you also restrict preview access in Netlify. The evaluation page asks search engines to skip it. This setting provides no authentication. Keep real photos and customer information out of the repository and test records. Confirm the existing service forms in Netlify without generating test leads on the live site.

## Evidence and limits

- The pilot uses manually reviewed completed sales. It has no live price feed. Only a confirmed working, good-condition, unlocked 16 GB Wi-Fi iPad mini A1432 with no reported battery damage can show the reviewed resale range. At least two qualifying sales must be within the last 365 days. The other three lanes explain the missing inputs. Missing evidence yields null values.
- Comparable sales in USD closed [March 11](https://swappa.com/listing/view/LAAM50937), [April 22](https://swappa.com/listing/view/LADT53977) and [September 8](https://swappa.com/listing/view/LAJP47630) of 2026. Check [Apple's model guide](https://support.apple.com/en-us/108043) and the [Dell 5500 series guide](https://dl.dell.com/manuals/common/powerconnect-5500-series_ug_en-us.pdf#page=34) for linked specifications. Keep asking prices separate from sold comparisons.
- Reference mode reads printed text on either image. It does not identify a device from its shape. The browser converts JPEG, PNG or WebP files up to 12 MB to smaller JPEGs for processing. Convert HEIC to JPEG if needed. Cover private text. Inspect the suggested model before continuing. Model text and answers reach the function. Photos stay on the device by default.
- In the original 67-node V5.1 export, Telegram receives submissions and the workflow uses Airtable for inventory. Its saved execution data could not establish live evaluation accuracy. Isolated parser checks missed the PowerConnect 5524 and VP239H-P, duplicated a brand and lost the Micro suffix. The website reuses the relevant approach for photo extraction separately. The original workflow is unchanged. Read [workflow/README.md](workflow/README.md) only if you want to test the optional cloud reader.

## What was checked

On December 20, 2026, the Windows download was prepared with a dependency-free Node preview. Local checks used Node 24 and Netlify CLI 27.31.0 in offline mode. From the project root use `node --test` to run the automated checks. For a second local check stop the Node preview, then run `node build.mjs` followed by `netlify dev --offline`. Keep new public pages on the allowlist in `build.mjs`. The build regenerates `dist`.

| Check | Result |
| --- | --- |
| Browser UI | Desktop example from the homepage to reviewed sales. The separate data destruction form leads straight to the footer. The preview accepted a sample pickup without sending any data. Phone layouts checked at 320, 390 and 400 CSS pixels. |
| Browser photo processing | Synthetic label identified. Two conflicting images and text-plus-image disagreement led to confirmation. Device correction changed the questions. |
| Local server and Netlify CLI | Multipart requests, valid and invalid cases, evidence expiration tests, unknown capacity, Dell guidance, asset paths, original service pages and separation of developer files. |
| Optional n8n | Exported Code nodes exercised with simulated provider responses. No n8n Cloud, Airtable or paid AI execution. |
| Still needed | Actual phone camera, real TechCykel samples, Windows PC, remote Netlify tester access and live integration if enabled. |

## Finish Phase A

Use one real TechCykel device with a known label, then one different category. Test typed model, label only, two photos and text plus photos. Record the expected model, actual result, corrections and reason for missing data. Use a short anonymous test ID. Also check unreadable labels, unsupported files, unknown storage, a reported lock, changing a wrong model, failed authorization and trying again. Check that the original pickup and data destruction forms remain available.

Before inviting others, confirm the URL works on your phone and desktop and that no price appears for an unsupported case. Check a complete result against its original sources. Verify the feedback draft. If enabling cloud vision, test one consented, non-sensitive image end to end and check data retention first. Keep a record of what worked and any unresolved errors.

During the limited pilot, leave the pull request open. To pause, revoke or rotate the test code and redeploy the preview. Closing the pull request without merging keeps the main branch unchanged. Plan the public access policy, remove both evaluation noindex directives and add the page to the sitemap at the later public release.
