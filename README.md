# Daily Trends Digest Agent

An agent that reads 5 news feeds for an industry you pick (Technology, Fashion, Food or Fitness) and writes a daily 5-bullet digest with source links and post ideas for a brand. Built with Next.js and Groq's free API.

## Features

- Choose an industry: Technology, Fashion, Food or Fitness
- Reads 5 RSS feeds for that industry
- Picks the 5 most important stories, with a one-line "why it matters" for each
- Every bullet links to its original source
- Suggests 3 post ideas a brand could publish today
- Download the digest as a PDF, with a colour theme per industry

## Screenshots

**The app: pick an industry, get a 5-bullet digest with source links** (shown here with Fitness)

![Fitness digest](screenshots/digest-fitness.png)

**Post ideas for a brand**

![Post ideas](screenshots/post-ideas.png)

**PDF export: every industry gets its own colour**

![Technology PDF](screenshots/pdf-tech.png)

![Food PDF](screenshots/pdf-food.png)

Sample file: [sample-digest.pdf](sample-digest.pdf)

## How it works

The logic is in `app/api/digest/route.js`.

| Step | What happens |
|---|---|
| 1. Fetch | `rss-parser` reads the 5 feeds of the chosen industry in parallel. If one feed fails, the others still work |
| 2. Prepare | The latest 6 articles per feed are given numbers: `[1]`, `[2]`, ... |
| 3. Summarise | The model gets the numbered list and must reply with JSON: article ids, headlines, one-line summaries and post ideas |
| 4. Validate | The JSON is parsed and every id is checked against the real article list |
| 5. Attach links | The source name and URL are added by my code from the original feed item, not by the model |
| 6. Export | The browser builds a PDF with `jsPDF`, with clickable source links |

## Feeds

| Industry | Sources |
|---|---|
| Technology | Hacker News, TechCrunch, The Verge, Ars Technica, Wired |
| Fashion | Vogue, Hypebeast, Fashionista, Harper's Bazaar, Elle |
| Food | Eater, Bon Appetit, Delish, Serious Eats, Food52 |
| Fitness | Men's Health, Women's Health, Runner's World, Self, Breaking Muscle |

To add an industry or change a feed, edit the `INDUSTRIES` object at the top of `app/api/digest/route.js`.

## Design choices

- **Ids instead of links:** the model returns article numbers and my code adds the URLs, so it cannot invent a link.
- **At most 2 bullets per source:** the prompt asks the model to cover different feeds instead of one site dominating the digest.
- **`Promise.allSettled`:** a broken or blocked feed does not crash the digest. The page shows which feeds were unavailable.
- **Strict JSON output:** easy to validate and render.
- **PDF built from a snapshot:** the PDF always matches the digest currently on screen, and the file name includes the industry and a timestamp.

## Tech

- Next.js (App Router, JavaScript)
- Groq API (free tier), model: `openai/gpt-oss-120b`
- `rss-parser` for feeds, `jsPDF` for PDF export

## Setup

```bash
git clone https://github.com/avnishasingh/daily-trends-agent.git
cd daily-trends-agent
npm install
```

Create a `.env.local` file in the project root:

```
GROQ_API_KEY=your_groq_api_key
```

Get a free key at https://console.groq.com, then run:

```bash
npm run dev
```

Open http://localhost:3000, pick an industry and click "Generate digest".

## Limitations

- Some websites block automated requests, so a feed can occasionally be unavailable.
- The PDF uses a basic font, so emojis and some special symbols are removed.
- The digest is generated on demand, not on a schedule.

## Next improvements

- Run it automatically every morning (cron job)
- Only use articles from the last 24 hours
- Email the digest to the user
- Let the user add their own RSS feeds