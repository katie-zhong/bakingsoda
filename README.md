# bakingsoda

a shareable project board for makers. 
keep track of what work inspires you, process artifacts, and what you made <3

- **paste anything** — a tweet, a pin, a repo, a pdf — and it lands on
  the counter, unfurled into a card
- **projects are recipes** — ingredients (tools, fonts, extracted
  palettes), the inspiration that fed them, a "how i made it" timeline,
  and the artifacts you shipped
- **private by default** — publishing anything is an explicit choice
- **embeddable** — your public board drops into any portfolio with one
  script tag. your portfolio's portfolio.

project statuses:

    ⏲️ `collecting inspiration` inspiration is inspirationing
    
    🧑‍🍳 `in the oven` still cooking...
    
    🍪 `ready to serve`  done + ready to show the world!
    
    🗑️ `orphaned` (i'll come back to it... someday...)

## reading the code

Start with [`ARCHITECTURE.md`](ARCHITECTURE.md) — it's the map. Then
[`src/db/schema.ts`](src/db/schema.ts), which is the whole idea in one
file. Decisions with tradeoffs are recorded in
[`docs/decisions/`](docs/decisions/) as ADRs.

## running locally

```bash
npm install
neon link --project-id dark-salad-94440428   # pulls Neon vars into .env.local
# then add NEON_AUTH_COOKIE_SECRET to .env.local (see .env.example)
npm run db:migrate            # create tables from ./drizzle
npm run dev                   # http://localhost:3000
```

## stack

Next.js (App Router) · TypeScript · Tailwind · Drizzle ORM ·
Neon Postgres · Vercel. Reasoning in
[ADR-0001](docs/decisions/0001-stack.md).
