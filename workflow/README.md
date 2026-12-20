# Optional n8n Cloud photo test

**Skip this during the first test.** The default website reads labels locally. This optional workflow can use your existing n8n and OpenAI accounts for submitted photos. It can incur n8n and API charges. The original V5.1 Telegram and Airtable flow stays separate.

## Connect later

1. Import `TechCykel-Web-V1.json` as a **new** workflow. It starts inactive. Keep the original workflow intact. There are no exported keys, pinned inputs, Telegram messages or Airtable nodes.
2. In **Web evaluation**, configure a Header Auth credential. Set its header name to `X-Techcykel-Key`. Use a long random secret of at least 24 characters, separate from the tester code.
3. In **Cheap Photo Identification (AI)** choose your n8n OpenAI HTTP Header Auth credential. Its header name is `Authorization` and the value is `Bearer` followed by a space and your OpenAI API key. Keep the key in n8n. The request uses the Responses API with `gpt-4o-mini`, a strict model-reading schema and `store: false`. Verify model access before enabling. Never put a key in chat, a repository, a screenshot or the browser.
4. Verify saved successful, failed and manual executions and progress saving are off. Confirm the effective hosting and provider retention settings. `store: false` alone does not guarantee zero retention. Never pin images. Use only non-sensitive test inputs.
5. Publish the new workflow when ready for the cloud test. Copy the Webhook's production HTTPS URL from your own n8n Cloud instance. Use the `/webhook/` URL for the pilot, even when the website is on a Netlify Deploy Preview.
6. In Netlify, set the following server environment variables for the preview's Functions. Redeploy the preview. The local `node preview.mjs` server always uses the on-device reader.

| Variable | What goes here |
| --- | --- |
| `EVALUATION_MODE` | `n8n` |
| `BETA_ACCESS_SECRET` | The invitation code for testers |
| `N8N_WEBHOOK_URL` | Your n8n Cloud production webhook URL |
| `N8N_WEBHOOK_SECRET` | The private header value from step 2 |

Only put these values in a trusted preview context. Do not expose them to unreviewed builds. Open `/evaluate` and check `ready`, `gate` and `vision`. All three should be true. Test the typed example first, then the synthetic label with consent. An unauthorized or invalid request must fail. Review the result and check execution storage without exposing credentials. Disable the cloud branch by clearing `EVALUATION_MODE`, redeploying and unpublishing the separate workflow. Remove unused webhook variables.

## Stable website contract

`GET /evaluate` returns only capability flags and a schema version. `POST /evaluate` accepts JSON or a multipart body containing a text field named `metadata` with the same JSON. Remote callers supply the invitation code in `X-Tester-Code`. Request bodies and responses should stay out of logs.

**Identify** with `{"schema_version":"1","action":"identify","text":"Dell PowerConnect 5524"}`. In local reading mode the browser may supply `labels` with up to two filtered model readings and `has_photos`. The browser prompts for manual entry if no model can be read. Cloud mode accepts `label_photo` and `item_photo` as distinct JPEG fields with `consent: true`. The server checks size and image markers. Each image has a 1,000,000-byte limit and maximum dimension of 1,800 pixels. Each browser upload is re-encoded before transfer.

The response includes `schema_version`, `request_id`, `status` set to `needs_confirmation`, `identification` and `warnings`. Match status is an aid for the reviewer. The user can edit the proposed name and equipment type.

**Evaluate** after the model is confirmed, sending the corrected name and condition.

```json
{
  "schema_version": "1",
  "action": "evaluate",
  "confirmed": true,
  "name": "Apple iPad mini A1432",
  "category": "Tablet",
  "condition": {
    "working": "yes",
    "cosmetic": "good",
    "storage": "16",
    "lock": "clear",
    "battery": "normal",
    "erased": "clear"
  }
}
```

The response has `status` set to `complete`, `identification`, `specifications`, `reference`, `condition`, `assumptions`, `valuation`, `recommendation`, `next_steps` and `warnings`. Each of the four valuation entries has `low`, `high`, `reason` and `evidence`. Missing dollar values are null. Failures use a non-success HTTP status, `status` set to `error`, a request ID and a safe message. The API rejects mismatched request IDs, unsupported prices and mismatched recommendations.

## Maintenance

The IF and HTTP Request nodes follow the tested structure of V5.1. The model receives resized photos for reading only. It cannot set values. The API sends an independent request ID, enforces the local evidence rules and never sends a tester code to n8n. Requests with no images skip the vision call. No transfer occurs to the inventory workflow.

After changing the rules, run `node workflow/generate.mjs` and `node --test`. Keep the generated export aligned with the site and recheck credentials, retention and the webhook path after any reimport. Only one published workflow should claim the path. Review [n8n Webhook](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/), [n8n settings](https://docs.n8n.io/workflows/settings/), [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs) and [Netlify environment variables](https://docs.netlify.com/build/environment-variables/overview/) if provider settings change.
