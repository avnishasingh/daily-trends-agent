import Parser from "rss-parser";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "openai/gpt-oss-120b";

// 5 feeds per industry. If a feed stops working, swap it with another RSS URL.
const INDUSTRIES = {
  Technology: [
    { name: "Hacker News", url: "https://hnrss.org/frontpage" },
    { name: "TechCrunch", url: "https://techcrunch.com/feed/" },
    { name: "The Verge", url: "https://www.theverge.com/rss/index.xml" },
    { name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/index" },
    { name: "Wired", url: "https://www.wired.com/feed/rss" },
  ],
  Fashion: [
    { name: "Vogue", url: "https://www.vogue.com/feed/rss" },
    { name: "Hypebeast", url: "https://hypebeast.com/feed" },
    { name: "Fashionista", url: "https://fashionista.com/.rss/full/" },
    { name: "Harper's Bazaar", url: "https://www.harpersbazaar.com/rss/all.xml/" },
    { name: "Elle", url: "https://www.elle.com/rss/all.xml/" },
  ],
  Food: [
    { name: "Eater", url: "https://www.eater.com/rss/index.xml" },
    { name: "Bon Appetit", url: "https://www.bonappetit.com/feed/rss" },
    { name: "Delish", url: "https://www.delish.com/rss/all.xml/" },
    { name: "Serious Eats", url: "https://feeds.feedburner.com/seriouseats/recipes" },
    { name: "Food52", url: "https://food52.com/blog.rss" },
  ],
  Fitness: [
    { name: "Men's Health", url: "https://www.menshealth.com/rss/all.xml/" },
    { name: "Women's Health", url: "https://www.womenshealthmag.com/rss/all.xml/" },
    { name: "Runner's World", url: "https://www.runnersworld.com/rss/all.xml/" },
    { name: "Self", url: "https://www.self.com/feed/rss" },
    { name: "Breaking Muscle", url: "https://breakingmuscle.com/feed/" },
  ],
};

const parser = new Parser({
  timeout: 10000,
  headers: { "User-Agent": "Mozilla/5.0 (compatible; DailyTrendsAgent/1.0)" },
});

export async function POST(req) {
  const { industry } = await req.json().catch(() => ({}));
  const FEEDS = INDUSTRIES[industry];
  if (!FEEDS) {
    return Response.json({ error: "Unknown industry" }, { status: 400 });
  }

  // STEP 1: Read all 5 feeds in parallel (one failing feed won't break the rest)
  const results = await Promise.allSettled(
    FEEDS.map(async (f) => {
      const feed = await parser.parseURL(f.url);
      return feed.items.slice(0, 6).map((it) => ({
        source: f.name,
        title: (it.title || "").trim(),
        link: it.link,
        snippet: (it.contentSnippet || "").slice(0, 200),
      }));
    })
  );

  const items = [];
  const failed = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") items.push(...r.value);
    else failed.push(FEEDS[i].name);
  });

  if (items.length === 0) {
    return Response.json({ error: "Could not read any feed" }, { status: 502 });
  }

  // STEP 2: Give every article a number so the AI can refer to it by id
  items.forEach((it, i) => (it.id = i + 1));
  const list = items
    .map((it) => `[${it.id}] (${it.source}) ${it.title} - ${it.snippet}`)
    .join("\n");

  // STEP 3: Ask the AI to pick the top 5 and write post ideas
  const prompt = `You are a social media strategist for a ${industry} brand.
Below are today's articles from 5 news feeds. Pick the 5 most important or interesting ones for a ${industry} audience.

Reply with ONLY valid JSON, no other text, in this exact shape:
{
  "bullets": [
    { "id": <article number>, "headline": "<short headline>", "summary": "<one sentence on why it matters>" }
  ],
  "post_ideas": ["<idea 1>", "<idea 2>", "<idea 3>"]
}

Rules:
- Exactly 5 bullets, each from a different article.
- Use no more than 2 bullets from the same source, so the digest covers different feeds.
- Use only article numbers from the list. Never invent articles.
- post_ideas: 3 specific post ideas a ${industry} brand could publish today, based on these stories.

ARTICLES:
${list}`;

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    return Response.json({ error: await res.text() }, { status: 500 });
  }

  const data = await res.json();
  const text = data.choices[0].message.content || "";

  // STEP 4: Parse the AI's JSON
  let parsed;
  try {
    parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    return Response.json({ error: "AI returned invalid JSON", raw: text }, { status: 500 });
  }

  // STEP 5: Attach the real link and source ourselves (AI cannot fake links)
  const bullets = (parsed.bullets || [])
    .slice(0, 5)
    .map((b) => {
      const it = items.find((x) => x.id === Number(b.id));
      return it
        ? { headline: b.headline, summary: b.summary, source: it.source, link: it.link }
        : null;
    })
    .filter(Boolean);

  return Response.json({
    date: new Date().toDateString(),
    industry,
    feeds: FEEDS.map((f) => f.name),
    failed,
    bullets,
    postIdeas: (parsed.post_ideas || []).slice(0, 5),
  });
}