# GenEstate

GenEstate helps Ontario real estate agents market a listing. Enter the facts about a home once and it writes an MLS description, an Instagram caption and an outreach email, then checks that copy against the facts. It can also furnish a photo of an empty room.

## What it does

- **Listing copy.** Gemini writes three pieces from the details you enter. Example listings retrieved from a pgvector knowledge base guide the style.
- **Claim check.** Exact number checks plus an AI judge look for statements the entered facts do not support. Flagged copy is rewritten once and checked again; anything left is shown to the agent.
- **Ontario wording check.** Rules drawn from RECO advertising guidance and the Ontario Human Rights Code flag risky phrases. The brokerage sign-off is added by code, not left to the model.
- **Virtual staging.** Upload a room photo and pick one of ten styles. Gemini detects the room type and returns a furnished version.
- **Rates.** Current Bank of Canada mortgage and overnight rates. Area sales figures from TRREB and CREA are off because republishing them needs permission; see [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).
- **Accounts.** Saved listings and a credit balance: 50 to start, 1 per listing, 5 per staged photo, nothing if a generation fails. There is no billing.

## Stack

| Part | Built with |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Backend | Python 3.11 or 3.12, FastAPI, async SQLAlchemy |
| Data | PostgreSQL with pgvector; Supabase for sign-in and image storage |
| AI | Gemini 2.5 Flash (text), Gemini 2.5 Flash Image (staging), `gemini-embedding-001` |

## Try it without any accounts

This runs the whole app on your machine with a throwaway database, a stand-in for Supabase and canned AI replies. You need Python 3.11 or 3.12 and Node 20.9 or newer.

```bash
cd backend
python3.12 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m devtools.local_stack
```

In a second terminal:

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000 and sign up with any email. Accounts last until the backend stops.

For real AI output, put `GOOGLE_API_KEY` in `backend/.env` and add `--real-ai` to the last backend command. One listing makes roughly 6 to 12 Gemini calls.

To rehearse failures, change how the stand-ins behave (`quota`, `down`, `badkey`, `slow`, `empty`, `bad_claim`, `not_a_room`, `ok`):

```bash
curl -X POST http://127.0.0.1:8999/_control -d '{"gemini":"quota"}'
```

## Run it with Supabase

1. Create a Supabase project. In its SQL editor, run [backend/db/setup.sql](backend/db/setup.sql).
2. Under Storage, create a **public** bucket named `genestate-assets`.
3. Copy `backend/.env.example` to `backend/.env` and fill it in. Each value says where to find it.
4. Load the example listings, then start the API:

```bash
cd backend
.venv/bin/python -m scripts.ingest_seed_data
.venv/bin/uvicorn app.main:app --reload
```

5. Start the frontend as above. API docs are at http://localhost:8000/docs.

Emails listed in `ADMIN_EMAILS` can manage the knowledge base and refresh market data at `/admin/market-status`.

Staged photos sit in a public bucket, so anyone with an image's URL can open it.

## Tests

```bash
cd backend && .venv/bin/python -m pytest
cd frontend && npm run lint && npm run build
```

The backend tests start their own PostgreSQL and use the same stand-ins as above. They need no keys and spend no quota.

## How accurate is the copy?

The eval writes copy for 30 made-up properties (90 pieces) and has a stronger model, Gemini 3.1 Pro, label every factual claim.

| Version | Unsupported claims | 95% interval |
|---|---|---|
| Original prompt | 5.0% (58 of 1,152) | 3.7–6.4% |
| Prompt that treats examples as style only | 1.6% (18 of 1,101) | 0.8–2.5% |
| That prompt plus check and rewrite | 1.5% (16 of 1,071) | 0.7–2.4% |

Most of the gain comes from the prompt. The last two intervals overlap, so this eval does not show that rewriting helps further.

Limits:

- The judge was compared with 80 blind labels from another AI model, not a person.
- The judge's rules were tuned on the same 90 pieces, so these are not held-out results.
- The live app checks with Gemini 2.5 Flash, a weaker judge than the eval's. It has missed invented remarks about local demand, so read the copy before publishing.

Code and saved results are in [backend/evals](backend/evals).

## Layout

```
backend/app/        API: routers, services, models
backend/devtools/   local stack and stand-ins for Supabase and Gemini
backend/evals/      claim-check eval, test properties, results
backend/tests/      pytest suite
frontend/src/       Next.js app
docs/               data source terms
```
