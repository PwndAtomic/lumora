# Lumora study generator

Open [Import → AI flashcards](https://uselumora.pages.dev/#/import/ai). Choose a file or paste text, check the extracted text, select chapters, output language and methods, then generate. Edit the question, four options, correct option and feedback before saving. Save creates a normal set with sections, Practice quiz and Mock exam. It never replaces existing sets.

## Default operation

No provider is enabled by default. Chrome's [Prompt API](https://developer.chrome.com/docs/ai/prompt-api) and [Edge Aion](https://learn.microsoft.com/microsoft-edge/web-platform/prompt-api) are attempted only for an already available model and supported language. No model download is requested. The independent fill-in method uses source sentences and glossary terms in their original language. Disable it if only AI responses are wanted. Guests keep an unsaved draft in memory only.

The Pages build verifies a pinned PDF.js archive and serves its modules from this origin only when a PDF is opened. Supports text PDFs, paragraphs, headings and text boxes from DOCX and PPTX, TXT, Markdown, SRT, CSV and TSV. Modern browser required for deflate-raw, modules and segmentation. PNG, JPEG, WebP and BMP use local Tesseract.js OCR. For PDFs, auto mode reads the digital text layer and runs OCR only on pages with sparse or damaged text. Use Scan every PDF page for mixed text and diagrams with labels. Text layer only skips OCR for PDFs. Choose the document language separately from the output language; all ten interface languages have OCR packs, and English can be added as a second language. Recognised text is editable. Low-confidence and failed pages are flagged, and cancellation keeps previously completed pages. No remote OCR or generative model is required. The initial download is approximately 5–7 MB depending on language and browser (additional language packs increase this). Recognition takes longer on mobile; pages are processed sequentially with image size and memory limits. Complex diagrams, cursive handwriting and precise tables may require manual correction. Maximum 40 MB per file, 2 million characters, 32 MB expanded Office XML. Split bigger documents.

## Optional cloud setup

Use **Cloudflare Pages → uselumora → production → Settings → Variables and Secrets**. Configure encrypted secrets, then redeploy. The existing GitHub deployment credentials are unrelated. Never copy a deployment token into the app. No workflow changes or new subscriptions are required.

Set AI_FREE_ONLY to a comma-separated subset of cloudflare,groq,pollinations,zai,openrouter **only after verifying each account has a provider-enforced free ceiling, no paid balance or automatic recharge, and permits your students, region and model use**. Leave out any provider for which this is uncertain. Remove a name to disable it on redeploy. No application counter can enforce an external account's billing plan, detect every pricing change or see other consumers of that account.

| Provider | Required Pages secrets | Checks |
| --- | --- | --- |
| cloudflare | AI_ACCOUNT_ID, CLOUDFLARE_AI_KEY (dedicated Workers AI inference token) | Workers Free only. [Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) gives 10,000 shared neurons/day. [GPT-OSS 20B](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/) uses 18,182 input and 27,273 output neurons per million tokens. Reserve up to 9,000/day, allow headroom for other traffic. |
| groq | GROQ_AI_KEY | Dedicated [Free organization](https://console.groq.com/docs/billing-faqs). Check [actual limits](https://console.groq.com/settings/limits) before enabling. [Published limits](https://console.groq.com/docs/rate-limits) for GPT-OSS 20B, 120B and Qwen 3.8 27B were 10 RPM, 100 RPD, 8k TPM, 200k TPD each. Lumora additionally shares a conservative 95 requests and 190k tokens/day across them. Remaining request/token headers and 429s trigger cooldowns. [Agreement](https://console.groq.com/docs/legal/services-agreement). |
| pollinations | POLLINATIONS_AI_KEY | [FAQ](https://enter.pollinations.ai/help) requires eligible balance even for free models. Keep disabled unless free-only balance is available. Catalog must explicitly mark a text model free and all pricing fields zero. Missing or changed fields skip inference. |
| zai | ZAI_AI_KEY | Standard API key only. [Price table](https://docs.z.ai/guides/overview/pricing.md) must list four Free cells for GLM-4.7-Flash or GLM-4.5-Flash. Never FlashX. Catalogs rechecked after five minutes. |
| openrouter | OPENROUTER_AI_KEY | [Free router](https://openrouter.ai/collections/free-models/) only, no fallback to paid models, zero price caps and 48 calls/day. Underlying providers can vary. Check [provider restrictions](https://openrouter.ai/terms). |

No Cohere trial, Scaleway introductory balance, paid fallback, Gemini cloud free tier for EU public use, or Puter account charges. See [Gemini terms](https://ai.google.dev/gemini-api/terms), [Scaleway](https://www.scaleway.com/en/generative-apis/), [Cohere](https://docs.cohere.com/docs/cohere-faqs), [Puter](https://docs.puter.com/user-pays-model/). A browser's on-device AI is separate from the Gemini web service.

## Privacy and reliability

External checkboxes start empty. A signed-in request sends only a selected passage (up to 2,200 characters), language and provider selection to Lumora. Providers see the passage and instructions, never files, login tokens or account IDs. Selected services may process passages outside the EU. Do not send sensitive material. Cancellation stops new work and aborts active browser requests. An already dispatched request may finish and count against quota.

D1 stores one revision-protected draft per account separately from study progress, up to 600 questions or 900,000 bytes. It stores title, sections, generated material (which can include original sentences), language and passage hashes. Files, raw passages, prompts and separate evidence quotes are excluded. Reopen the same source with the same language to skip completed passages. Quotes are available during initial review only. Delete draft or save set to clear it. A changed revision blocks stale writes.

One atomic SQL reservation checks all counters before each call. UTC day and minute windows, one in-flight request per user and per provider, expiring leases, 40 cloud passages/day/user and 8/minute. Prompt bytes plus output allowance are conservative estimates. Failed attempts also consume reservations. Schema, bounds, option uniqueness, answer position and verbatim evidence are checked. These checks cannot prove semantic correctness or uniqueness of the correct answer. Human review is essential.

Run node cloudflare/test-ai.mjs with Node 24, then python3 cloudflare/build.py with npm available. Tests use in-memory SQLite and mocked inference. Production applies cloudflare/schema.sql idempotently and /api/health checks the two additional tables.

## OCR assets
The deployment builds Tesseract.js 6.0.1, a pinned LSTM WASM runtime and ten pinned compressed traineddata packages from npm. Only selected packs and the compatible runtime are downloaded by the browser. The worker and packs are served from the same origin; input images and PDF pages stay in browser memory. A disposable worker owns the recognition runtime, including language loading, so Stop can interrupt it. The CSP permits WebAssembly compilation without enabling JavaScript unsafe-eval.
