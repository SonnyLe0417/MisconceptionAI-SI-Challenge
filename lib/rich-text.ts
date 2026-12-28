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
