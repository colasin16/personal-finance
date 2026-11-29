# Personal Finance Space

A shared personal-finance app for two people. Drop the monthly PDF statements from all your banks; the app extracts every transaction, categorizes them, finds transfers between your own accounts, and shows where the money goes, for the household, the shared accounts, or each person.

See [PLAN.md](./PLAN.md) for the product plan and architecture.

## Quick start

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

On the login screen, click **Demo as Alex** (or **Sam**). This creates the household "Alex & Sam" with three accounts (one shared) and imports May–Sep 2026 sample statements. Go to **Import** and drop the October PDFs from `samples/` to watch the pipeline run.

You can also sign in with any email. Without Supabase Auth configured, the "magic link" is mocked and signs you in immediately. From there you create a household and invite your partner with a copyable link.

## Runs fully offline

Every external service sits behind an adapter. With no environment variables set, the app uses local mocks. **Settings → About** shows which mode each service is in.

Statements are read and categorized entirely in code, with no LLM or external API. Each supported bank has a parser in `src/lib/parsers/` (others fall back to a generic parser). Categories come from your rules, merchant memory and the default category keywords.

| Service | Default (mock) | Real (set in `.env.local`) |
| --- | --- | --- |
| Database | Embedded PGlite in `.data/pglite` | `DATABASE_URL` (Postgres / Supabase) |
| PDF storage | Local disk `.data/uploads` | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` |
| Auth | Signed-cookie session, instant "magic link" | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (Supabase Auth: email link + one-time code, see below) |
| Background jobs | In-process queue | Inngest (planned) |
| Bank sync | Simulated banks with generated transactions | `ENABLE_BANKING_APP_ID`, `ENABLE_BANKING_PRIVATE_KEY` ([Enable Banking](https://enablebanking.com), see [`OPEN_BANKING.md`](OPEN_BANKING.md)) |
| Bank logos | Coloured lettermarks | `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID` ([Brandfetch Logo API](https://docs.brandfetch.com/logo-api/overview), free). Logos are embedded from Brandfetch's CDN as its terms require. Bank domains are in `src/lib/banks.ts`. |

Copy `.env.example` to `.env.local` to configure. Migrations in `drizzle/` run automatically on startup. Delete `.data/` to start from scratch.

Production refuses to start without Supabase Auth, because mock sign-in needs only an email. `ALLOW_MOCK_AUTH=1` overrides this for throwaway deployments; it then requires an `AUTH_SECRET` of 32+ characters, and demo login stays off unless `ENABLE_DEMO=1`. Demo login is never available with Supabase Auth.

Production also requires `DATA_ENCRYPTION_KEY` (`openssl rand -base64 32`). Statement PDFs are encrypted with AES-256-GCM before they reach storage, and account IBANs are stored only as an HMAC keyed by it. Keep a backup of the key: without it, stored PDFs can't be read. Data stored before encryption is migrated by running `pnpm exec tsx --env-file=.env.production.local scripts/secure-existing-data.ts` once after deploying (it's safe to rerun).

### Bank sync

The **Bank connections** section of the Accounts page links banks through Enable Banking (PSD2, read-only). A Vercel cron (`vercel.json`, daily at 05:00 UTC) calls `GET /api/cron/bank-sync`, which syncs every active connection and emails consent-expiry reminders. In production it requires `CRON_SECRET` (Vercel sends it as a bearer token). Locally, open `http://localhost:3000/api/cron/bank-sync` to run it by hand. Bank sync only adds transactions after each account's PDF coverage and never changes existing ones. Details in [`OPEN_BANKING.md`](OPEN_BANKING.md).

### Supabase Auth setup

1. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (Project Settings → API Keys; the legacy anon key also works as `SUPABASE_ANON_KEY`). Set `APP_URL` to the public URL of the app (e.g. `https://finance.example.com`) so email links point to it.
2. In **Authentication → URL Configuration**, set the Site URL to `APP_URL` and add `APP_URL/auth/callback**` to the Redirect URLs.
3. Auth emails are sent by the app, not by Supabase's dashboard templates. Supabase's [Send Email Hook](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook) calls `POST /api/auth/send-email`, which renders a [React Email](https://react.email) template from `src/emails/` in the user's language and sends it with [Resend](https://resend.com):
   - **Resend:** add and verify your sending domain (SPF, DKIM, and ideally DMARC DNS records). Turn **off** click tracking for it, because tracking rewrites the sign-in link. Create an API key with "Sending access".
   - **Environment variables** (Vercel → Settings → Environment Variables, plus `.env.local` to send for real locally): `RESEND_API_KEY`, `EMAIL_FROM` (e.g. `Personal Finance Space <auth@personal-finance.space>`, on the verified domain) and `SEND_EMAIL_HOOK_SECRET` (next step). Redeploy after adding them.
   - **Supabase:** in **Authentication → Auth Hooks**, add a **Send Email** hook of type **HTTPS** with the URL `APP_URL/api/auth/send-email`. Generate a secret there and copy it into `SEND_EMAIL_HOOK_SECRET` as shown, i.e. `v1,whsec_…`. Once the hook is enabled, Supabase sends no auth emails itself (any SMTP settings are unused), and its email rate limits no longer apply.
   - Vercel Deployment Protection must not cover the hook URL. Use the production domain, which isn't protected by default.

   The email has the one-time code and a button. The sign-in form asks for the code, so the email can be read on any device. The button opens `/auth/confirm`, which works in any browser and asks for one click, so mail scanners that open links can't use it up. The form expects 8-digit codes (**Authentication → Providers → Email → Email OTP Length**); if you change the length, update `CODE_LENGTH` in `src/app/login/login-form.tsx`.

   Emails use the language saved on the user (`users.locale`):
   - New users get the language of the page they signed up from, sent to Supabase as sign-up metadata.
   - Picking a language, in the app or on the sign-in page, saves it.

   Copy lives in `messages/<locale>/emails.json`. Preview templates with `pnpm email:dev`. Without `RESEND_API_KEY`, development logs emails to the console instead of sending them.

`src/proxy.ts` refreshes the session on every request. App users get the same id as their Supabase user, which is what `auth.uid()` in the Row Level Security policies expects.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js |
| `pnpm test` | Vitest: domain logic, the full PDF → transactions pipeline, Postgres RLS policies |
| `pnpm typecheck` / `pnpm lint` | TypeScript / ESLint |
| `pnpm samples` | Regenerate the sample bank statements in `samples/` |
| `pnpm db:generate` | Generate a Drizzle migration after editing `src/lib/db/schema.ts` |
| `pnpm db:migrate` | Apply migrations and seed banks on `DATABASE_URL`. Runs automatically on Vercel (`vercel-build`); on other hosts run it before `pnpm build`. The embedded PGlite database migrates itself on startup |
| `pnpm email:dev` | React Email preview of the email templates in `src/emails` on http://localhost:3030 (`src/emails/previews` adds other languages and variants) |
| `pnpm storybook` / `pnpm build-storybook` | Storybook on http://localhost:6006: components in isolation with fake data (`src/stories/fixtures.ts`), language and light/dark toolbar switches. Server actions are replaced by mocks in `.storybook/mocks/actions` |

## How sharing works

- Each account has one or more **owners**, each with a share (50/50 by default for shared accounts). The per-person dashboard counts shared accounts at that person's share.
- Both partners see each other's accounts unless an account is marked **private**.
- Transfers between your own accounts are detected and excluded from income and spending.
- Money back into an expense category (e.g. a friend's share of a dinner) offsets that category's spending instead of counting as income.
- Category changes and rules apply to the whole household. Every edit is recorded in the transaction's history.

Authorization is enforced twice. The server layer (`src/lib/queries.ts`, `src/lib/actions/*`) scopes every query, and Postgres Row Level Security (migration `drizzle/0006_row_level_security.sql`, applied by `pnpm db:migrate`) checks it again. Signed-in requests use `getUserDb(userId)`, which runs each query as the `authenticated` role with `auth.uid()` set to the user. `getSystemDb()` bypasses RLS and is only for sign-in, onboarding, invites and the background statement pipeline. The policies are tested in `tests/rls.test.ts`.

## Languages and themes

The UI is available in **English and Spanish** ([next-intl](https://next-intl.dev)). The language comes from the `locale` cookie set by the language switch in the header, and falls back to the browser's `Accept-Language`. URLs don't change between languages. The light, dark and system themes use `next-themes`.

- Translations are in `messages/<locale>/<namespace>.json`. English is the source of truth, and keys are type-checked against it.
- Server errors are thrown as `UserError` codes (`src/lib/errors.ts`) and translated from `messages/*/errors.json`.
- Default category names are translated by slug (`src/lib/i18n/categories.ts`). Categories you rename are shown exactly as you typed them.
- To add a language: add it to `LOCALES` in `src/i18n/config.ts` and copy `messages/en/` to `messages/<locale>/`, then translate. `tests/i18n.test.ts` fails if any key or placeholder is missing.

## Project layout

```
src/app/            routes: (app)/dashboard, import, transactions, statements/[id], issues, accounts, settings
src/components/     UI (shadcn/ui), charts (TradingView Lightweight Charts™), shell, feature components
src/lib/db/         Drizzle schema, DB adapter (PGlite/Postgres), seeds
src/lib/pipeline/   upload → extract text → parse → dedupe → categorize → detect transfers
src/lib/services/   storage and job-queue adapters (mock + real)
src/lib/actions/    server actions (all mutations)
src/lib/queries.ts  read models (dashboard, issues, transactions, completeness)
src/i18n/, messages/ locale config and en/es translations
samples/            generated sample statements for 3 accounts, May–Oct 2026
```

Charts use [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/) (Apache-2.0). The attribution logo is kept on the charts as the license requires.
