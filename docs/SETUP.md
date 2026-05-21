# Fitnessmaster — Setup

Follow these once. Most steps are commands I (Claude) can run with you when you're ready —
this doc is the map. Anything that needs a login, a phone, or a secret is marked **YOU**.

---

## 0. What you need first (YOU)

1. **Hevy API key** — go to https://hevy.com/settings?developer, create a key, copy it.
2. **Health Auto Export** — install the app on your iPhone from the App Store (paid).
3. **Supabase account** — sign up free at https://supabase.com.

---

## 1. Create the Supabase project (YOU)

1. In Supabase, click **New project**. Pick a name (e.g. `fitnessmaster`) and a database password (save it).
2. When it's ready, open **Settings → API** and copy:
   - **Project URL** (looks like `https://abcd.supabase.co`)
   - **service_role** key (the secret one — keep it private)
   - The part after `https://` and before `.supabase.co` is your **project ref** (e.g. `abcd`).
3. Open **Settings → Database → Connection string → URI** and copy it (for AI queries later).

Then copy `.env.example` to `.env` and paste these values in.

```bash
cp .env.example .env   # then edit .env with your values
```

---

## 2. Create the database tables

Two ways — either works:

**Easy (dashboard):** open Supabase → **SQL Editor** → paste the contents of
`supabase/migrations/0001_initial_schema.sql` → **Run**.

**CLI (what I'll use):**
```bash
brew install supabase/tap/supabase          # one-time: install the Supabase CLI
supabase link --project-ref <PROJECT_REF>   # connect this folder to your project
supabase db push                            # applies the migrations in supabase/migrations
```

After this you should see the tables (`hevy_workouts`, `activities`, etc.) under **Table Editor**.

---

## 3. Deploy the two sync functions

```bash
# Hevy puller (called by the hourly schedule)
supabase functions deploy hevy-sync

# Apple receiver — '--no-verify-jwt' lets the phone app call it using only our own
# secret header (x-import-secret), instead of a Supabase login token.
supabase functions deploy apple-import --no-verify-jwt
```

---

## 4. Set the secrets the functions need

```bash
supabase secrets set HEVY_API_KEY="<your-hevy-key>"
supabase secrets set APPLE_IMPORT_SECRET="<a-long-random-password-you-make-up>"
```

(`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to functions automatically — no need to set them.)

---

## 5. Test the Hevy pull right now

```bash
curl -X POST "https://<PROJECT_REF>.supabase.co/functions/v1/hevy-sync" \
  -H "Authorization: Bearer <SERVICE_ROLE_KEY>"
```

Expected: `{"ok":true,"workouts_written":N}`. Check **Table Editor → hevy_workouts** — your
workouts should be there, with exercises and sets.

---

## 6. Schedule the Hevy pull every hour

Edit `supabase/migrations/0002_schedule_hevy_sync.sql`, replace `<PROJECT_REF>` and
`<SERVICE_ROLE_KEY>`, then run it in the Supabase **SQL Editor**. Check it worked:

```sql
select * from cron.job;                    -- should list "hevy-hourly"
```

---

## 7. Point the phone at the Apple receiver (YOU)

Your apple-import URL is:
```
https://<PROJECT_REF>.supabase.co/functions/v1/apple-import
```

In **Health Auto Export** on your iPhone:
1. Create a new **Automation** → type **REST API**.
2. **URL**: the apple-import URL above.
3. **Method**: POST, **Format**: JSON.
4. Add a **Header**: name `x-import-secret`, value = the same `APPLE_IMPORT_SECRET` you set in step 4.
5. Choose the data to send (workouts + the metrics you care about: heart rate, steps, sleep, etc.).
6. Set it to run on a schedule (e.g. every hour or once a day) and **Save**.
7. Tap **Run / Export now** once to test.

Check **Table Editor → activities** and **health_metrics** for your data.

---

## 8. Verify + ask the AI

Look at **Table Editor → sync_log** to confirm both `hevy` and `apple` rows say `success`.

Then I can connect to your database (using `SUPABASE_DB_URL` from `.env`) and answer things like:
- "What's my bench press PR and 4-week volume trend?"
- "Total running distance this month vs last."

---

## Troubleshooting

- **`sync_log` shows an error** — open the row; the `error` column says what went wrong.
- **Hevy returns 401** — the API key is wrong or not a Pro account.
- **Apple posts return 401** — the `x-import-secret` header doesn't match the secret you set.
- **No Apple data** — make sure the automation is enabled and you tapped "Run" at least once;
  some metrics only appear after the next scheduled run.
