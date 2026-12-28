export type RichSegment = {
  kind: "text" | "code" | "bold";
  value: string;
};

export function tokenizeRichText(input: string): RichSegment[] {
  if (!input) return [];
  const segments: RichSegment[] = [];
  let plain = "";
  let i = 0;

  const flushPlain = () => {
    if (plain) {
      segments.push({ kind: "text", value: plain });
      plain = "";
    }
  };

  while (i < input.length) {
    const ch = input[i];

    if (ch === "\\" && input[i + 1] === "$") {
      plain += "$";
      i += 2;
      continue;
    }

    if (ch === "$") {
      if (input[i + 1] === "$") {
        plain += "$$";
        i += 2;
        continue;
      }
      const searchEnd = Math.min(input.length, i + 82);
      let end = -1;
      for (let j = i + 1; j < searchEnd; j++) {
        if (input[j] === "\n" || input[j] === "\r") break;
        if (input[j] === "$") {
          end = j;
          break;
        }
      }
      if (end > i + 1) {
        const inner = input.slice(i + 1, end);
        if (
          !/^\s|\s$/.test(inner) &&
          /[=+\-*/^_\\<>≤≥≠√π∞()a-zA-Z]/.test(inner) &&
          !/^\d[\d,.]*\s+[a-zA-Z]{2,}/.test(inner) &&
          !/^\d[\d,.]*$/.test(inner)
        ) {
          flushPlain();
          segments.push({ kind: "code", value: inner });
          i = end + 1;
          continue;
        }
      }
      plain += ch;
      i++;
      continue;
    }

    if (ch === "`") {
      const end = input.indexOf("`", i + 1);
      if (end > i + 1) {
        flushPlain();
        segments.push({ kind: "code", value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
      plain += ch;
      i++;
      continue;
    }

    if (ch === "*" && input[i + 1] === "*") {
      const end = input.indexOf("**", i + 2);
      if (end > i + 2) {
        flushPlain();
        segments.push({ kind: "bold", value: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
      plain += "**";
      i += 2;
      continue;
    }

    plain += ch;
    i++;
  }

  flushPlain();
  return segments;
}
