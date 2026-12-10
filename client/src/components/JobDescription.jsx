/*
  Shows a job description as written in Admin → Careers:
  - a blank line starts a new paragraph, single line breaks are kept
  - lines starting with "-", "*", "•" or "1." / "1)" become a list
  - "Heading:" on its own line becomes a small heading
  Older one-line descriptions show exactly as before.
*/

const BULLET = /^\s*(?:[-*•▪◦]|\d{1,2}[.)])\s+/;
const NUMBERED = /^\s*\d{1,2}[.)]\s+/;
const HEADING = /^[^.!?]{2,60}:$/;

// "Skills: • Figma • Illustrator" → separate bullet lines
const splitInlineBullets = (line) => {
  const parts = line.split(/\s+•\s+/);
  if (parts.length < 3 && !(parts.length === 2 && line.trim().startsWith("•"))) return [line];
  return parts
    .map((p, i) => (i === 0 && !p.trim().startsWith("•") ? p : `• ${p.replace(/^•\s*/, "")}`))
    .filter((p) => p.trim());
};

function parseJobDescription(text) {
  const lines = String(text || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .flatMap(splitInlineBullets);

  const blocks = [];
  let current = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      current = null;
      continue;
    }
    if (BULLET.test(line)) {
      const ordered = NUMBERED.test(line);
      if (!current || current.type !== "list" || current.ordered !== ordered) {
        current = { type: "list", ordered, items: [] };
        blocks.push(current);
      }
      current.items.push(line.replace(BULLET, ""));
    } else if (HEADING.test(line)) {
      blocks.push({ type: "heading", text: line.slice(0, -1) });
      current = null;
    } else if (current && current.type === "paragraph") {
      current.lines.push(line);
    } else {
      current = { type: "paragraph", lines: [line] };
      blocks.push(current);
    }
  }
  return blocks;
}

export default function JobDescription({ text, className = "", tone = "dark" }) {
  const blocks = parseJobDescription(text);
  if (!blocks.length) return null;
  const heading = tone === "dark" ? "text-white/70" : "text-black/70";
  const marker = tone === "dark" ? "marker:text-white/30" : "marker:text-black/30";

  return (
    <div className={`space-y-2.5 break-words [overflow-wrap:anywhere] leading-relaxed ${className}`}>
      {blocks.map((block, i) => {
        if (block.type === "heading") {
          return (
            <p key={i} className={`pt-1 text-xs font-semibold uppercase tracking-wider ${heading}`}>
              {block.text}
            </p>
          );
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List key={i} className={`space-y-1 pl-5 ${block.ordered ? "list-decimal" : "list-disc"} ${marker}`}>
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </List>
          );
        }
        return (
          <p key={i}>
            {block.lines.map((line, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {line}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
