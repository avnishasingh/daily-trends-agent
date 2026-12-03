
"use client";
import { useState } from "react";

const INDUSTRY_LIST = [
  { name: "Technology" },
  { name: "Fashion" },
  { name: "Food" },
  { name: "Fitness" },
];

const THEME = {
  Technology: [13, 148, 136],
  Fashion: [219, 39, 119],
  Food: [234, 88, 12],
  Fitness: [22, 163, 74],
};

export default function Home() {
  const [industry, setIndustry] = useState("Technology");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    setData(null);

    try {
      const r = await fetch("/api/digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ industry }),
      });

      setData(await r.json());
    } catch {
      setData({ error: "Network error" });
    }

    setLoading(false);
  }

  async function downloadPdf() {
    const d = data;
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const M = 48;
    const maxW = W - M * 2;
    const accent = THEME[d.industry] || [13, 148, 136];

    doc.setLineHeightFactor(1.3);

    // Clean text for PDF
    const clean = (s = "") =>
      String(s)
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/[–—]/g, "-")
        .replace(/…/g, "...")
        .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "")
        .trim();

    // Header band
    doc.setFillColor(...accent);
    doc.rect(0, 0, W, 100, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(26);
    doc.text(`${d.industry} Daily Digest`, M, 50);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.text(`${d.date}   |   Top 5 stories + post ideas`, M, 74);

    let y = 100 + 30;

    const ensure = (need) => {
      if (y + need > H - 50) {
        doc.addPage();
        y = M;
      }
    };

    // Top 5 stories
    const textX = M + 36;
    const textW = maxW - 36;

    d.bullets.forEach((b, i) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      const headLines = doc.splitTextToSize(
        clean(b.headline),
        textW
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      const sumLines = doc.splitTextToSize(
        clean(b.summary),
        textW
      );

      const blockH =
        headLines.length * 18 +
        sumLines.length * 14.5 +
        30;

      ensure(blockH + 12);

      // Number badge
      doc.setFillColor(...accent);
      doc.circle(M + 13, y + 13, 13, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(String(i + 1), M + 13, y + 17, {
        align: "center",
      });

      // Headline
      doc.setTextColor(20, 20, 20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text(headLines, textX, y + 14);

      let yy = y + headLines.length * 18 + 4;

      // Summary
      doc.setTextColor(70, 70, 70);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.text(sumLines, textX, yy + 8);

      yy += sumLines.length * 14.5 + 8;

      // Source link
      doc.setTextColor(...accent);
      doc.setFontSize(10);
      doc.textWithLink(
        `${clean(b.source)}  -  read more`,
        textX,
        yy + 10,
        { url: b.link }
      );

      yy += 22;

      // Divider
      doc.setDrawColor(228, 228, 228);
      doc.line(M, yy + 6, W - M, yy + 6);

      y = yy + 22;
    });

    // Post ideas
    ensure(60);

    doc.setTextColor(...accent);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("Post ideas", M, y + 14);

    y += 34;

    d.postIdeas.forEach((p) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);

      const lines = doc.splitTextToSize(
        clean(p),
        maxW - 28
      );

      const h = lines.length * 14.5 + 18;

      ensure(h + 10);

      doc.setFillColor(255, 247, 224);
      doc.roundedRect(M, y, maxW, h, 6, 6, "F");

      doc.setTextColor(60, 50, 20);
      doc.text(lines, M + 14, y + 20);

      y += h + 10;
    });

    // Sources
    ensure(40);
    y += 8;

    doc.setTextColor(130, 130, 130);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);

    doc.text(
      doc.splitTextToSize(
        `Sources: ${clean(d.feeds.join(", "))}`,
        maxW
      ),
      M,
      y + 10
    );

    // Footer with page numbers on every page
    const pages = doc.getNumberOfPages();

    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFontSize(9);
      doc.setTextColor(150, 150, 150);

      doc.text(
        `Daily Trends Digest Agent   |   Page ${p} of ${pages}`,
        W / 2,
        H - 24,
        { align: "center" }
      );
    }

    const stamp = new Date()
      .toISOString()
      .slice(0, 16)
      .replace(/[:T]/g, "-");

    doc.save(
      `${d.industry.toLowerCase()}-digest-${stamp}.pdf`
    );
  }

  return (
    <div className="page">
      <style>{css}</style>

      <main className="wrap">
        <span className="badge">
          Agentic AI · Quest 2
        </span>

        <h1>Daily Trends Digest</h1>

        <p className="sub">
          Pick an industry. The agent reads 5 news feeds,
          picks the 5 stories that matter, and suggests
          what a brand could post about today.
        </p>

        <div className="tabs">
          {INDUSTRY_LIST.map((i) => (
            <button
              key={i.name}
              className={`tab ${
                industry === i.name ? "active" : ""
              }`}
              onClick={() => {
                setIndustry(i.name);
                setData(null);
              }}
              disabled={loading}
            >
              {i.icon} {i.name}
            </button>
          ))}
        </div>

        <button
          className="gen"
          onClick={generate}
          disabled={loading}
        >
          {loading
            ? "Reading feeds..."
            : `Generate ${industry} digest`}
        </button>

        {loading && (
          <div className="loading">
            <span className="spinner" />
            Fetching 5 {industry} feeds and writing the digest...
          </div>
        )}

        {data?.error && (
          <div className="error">
            Error: {data.error}
          </div>
        )}

        {data?.bullets && (
          <>
            <div className="meta">
              <span>
                {data.industry} · {data.date}
              </span>

              <button
                className="dl"
                onClick={downloadPdf}
              >
                Download PDF
              </button>
            </div>

            <div className="list">
              {data.bullets.map((b, i) => (
                <div
                  className="card"
                  key={i}
                  style={{
                    animationDelay: `${i * 0.1}s`,
                  }}
                >
                  <div className="num">
                    {i + 1}
                  </div>

                  <div>
                    <div className="headline">
                      {b.headline}
                    </div>

                    <div className="summary">
                      {b.summary}
                    </div>

                    <a
                      href={b.link}
                      target="_blank"
                      rel="noreferrer"
                      className="src"
                    >
                      {b.source} ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>

            <h2>Post ideas</h2>

            <div className="ideas">
              {data.postIdeas.map((p, i) => (
                <div className="idea" key={i}>
                  💡 {p}
                </div>
              ))}
            </div>

            <p className="foot">
              Sources: {data.feeds.join(", ")}
              {data.failed?.length > 0 &&
                ` (unavailable today: ${data.failed.join(", ")})`}
            </p>
          </>
        )}
      </main>
    </div>
  );
}

const css = `
.page{min-height:100vh;background:radial-gradient(1000px 500px at 50% -100px,#1f3a4d 0%,#0b0b12 60%);color:#e8e8f0;font-family:system-ui,-apple-system,sans-serif;padding:48px 20px}
.wrap{max-width:720px;margin:0 auto}
.badge{display:inline-block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#5eead4;background:rgba(94,234,212,.12);border:1px solid rgba(94,234,212,.3);padding:5px 12px;border-radius:999px}
h1{font-size:40px;margin:14px 0 8px;background:linear-gradient(90deg,#fff,#5eead4);-webkit-background-clip:text;background-clip:text;color:transparent}
h2{margin:32px 0 12px;font-size:20px}
.sub{color:#a0a0b8;line-height:1.6;margin:0 0 24px}
.tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px}
.tab{background:rgba(255,255,255,.05);color:#d0d0e0;border:1px solid rgba(255,255,255,.12);padding:9px 16px;border-radius:999px;font-size:14px;cursor:pointer;transition:.2s}
.tab:hover:not(:disabled){border-color:#5eead4}
.tab.active{background:rgba(94,234,212,.18);border-color:#5eead4;color:#fff}
.tab:disabled{opacity:.6;cursor:wait}
.gen{padding:14px 26px;font-size:16px;font-weight:600;color:#06231f;background:linear-gradient(135deg,#2dd4bf,#5eead4);border:none;border-radius:12px;cursor:pointer}
.gen:disabled{opacity:.6;cursor:wait}
.loading{margin-top:24px;color:#a0a0b8;display:flex;align-items:center;gap:10px}
.spinner{width:16px;height:16px;border:2px solid rgba(255,255,255,.2);border-top-color:#5eead4;border-radius:50%;animation:spin .8s linear infinite}
.meta{display:flex;justify-content:space-between;align-items:center;margin:32px 0 14px;color:#a0a0b8;font-size:14px}
.dl{background:rgba(255,255,255,.06);color:#d0d0e0;border:1px solid rgba(255,255,255,.14);padding:7px 14px;border-radius:999px;font-size:13px;cursor:pointer}
.dl:hover{border-color:#5eead4}
.list{display:flex;flex-direction:column;gap:12px}
.card{display:flex;gap:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:16px 18px;animation:fade .45s ease both}
.num{flex:none;width:30px;height:30px;border-radius:50%;background:rgba(94,234,212,.15);color:#5eead4;display:flex;align-items:center;justify-content:center;font-weight:700}
.headline{font-size:18px;font-weight:600;color:#fff;margin-bottom:4px}
.summary{color:#b8b8cc;line-height:1.5;margin-bottom:8px}
.src{color:#5eead4;font-size:13px;text-decoration:none}
.src:hover{text-decoration:underline}
.ideas{display:flex;flex-direction:column;gap:10px}
.idea{background:rgba(251,191,36,.08);border:1px solid rgba(251,191,36,.25);border-radius:12px;padding:12px 16px;line-height:1.5}
.foot{margin-top:28px;color:#707088;font-size:13px}
.error{margin-top:24px;padding:14px 18px;border-radius:12px;background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.4);color:#fca5a5;word-break:break-word}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes fade{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
`;
