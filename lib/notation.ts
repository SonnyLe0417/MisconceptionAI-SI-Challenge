// Named operations are recognized only when the entire expression matches a
// supported form. Keep the original display separate from the exact arithmetic
// used for verification so a transcription never shows a worked-out rewrite.
const decimal = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`;
const percent = new RegExp(String.raw`^(${decimal})\s*\\?%(?:\s*(?:of|de|\\text\{ (?:of|de) \}|[×*]|\\times|\\cdot)\s*(${decimal}))?$`, "i");
const mean = new RegExp(String.raw`^(?:mean|average|media|promedio|\\operatorname\{(?:mean|media)\})\s*\(\s*(-?${decimal}(?:\s*,\s*-?${decimal})+)\s*\)$`, "i");
const rectangle = new RegExp(String.raw`^(area|perimeter) of (?:a )?(${decimal})\s*(?:by|×|x|\\times)\s*(${decimal}) rectangle$`, "i");
const rectEs = new RegExp(String.raw`^(área|perímetro) de (?:un )?rectángulo de (${decimal})\s*(?:por|×|x|\\times)\s*(${decimal})$`, "i");

export function namedOperation(source: string) {
  if (source.length > 200) return;
  const text = source.trim().replaceAll("−", "-").replace(/\s+/g, " ");
  const rate = percent.exec(text);
  if (rate) {
    const [, part, whole] = rate;
    return {
      kind: "percent" as const,
      expression: "(" + part + "/100)" + (whole ? "*" + whole : ""),
      display: part + "\\%" + (whole ? "\\times " + whole : ""),
      unscaled: whole ? part + "*" + whole : part,
    };
  }
  const list = mean.exec(text);
  if (list) {
    const values = list[1].split(",").map(item => item.trim());
    const sum = values.join("+");
    return {
      kind:"mean" as const, sum, count: values.length,
      expression: "(" + sum + ")/" + values.length,
      display: "\\operatorname{" + (/media|promedio/i.test(text) ? "media" : "mean") + "}(" + values.join(",") + ")",
    };
  }
  const english = rectangle.exec(text);
  const rect = english ?? rectEs.exec(text);
  if (rect) {
    const [, title, width, height] = rect;
    if (Number(width) <= 0 || Number(height) <= 0) return;
    const isArea = /^[aá]/i.test(title);
    const area = width + "*" + height;
    const perimeter = "2*(" + width + "+" + height + ")";
    return {
      kind:"rectangle" as const,
      expression: isArea ? area : perimeter,
      swapped: isArea ? perimeter : area,
      display: "\\text{" + (english ? title + " of a " : title + " de un rectángulo de ") + "}" + width + "\\times " + height + (english ? "\\text{ rectangle}" : ""),
    };
  }
}

// This restricted proportion has a unique nonzero solution when all known
// quantities are positive. General variable denominators stay unsupported.
export function proportion(source: string) {
  if (source.length > 200) return;
  const parts = /^\s*([1-9]\d*)\s*([:/])\s*([1-9]\d*)\s*=\s*([1-9]\d*)\s*\2\s*([a-z])\s*$/i.exec(source);
  if (!parts) return;
  const [, a, divider, b, c, variable] = parts;
  return {
    a,b,c,variable, left: a+"*"+variable, right: b+"*"+c,
    display: divider === ":" ? [a,":",b,"=",c,":",variable].join("") :
      "\\frac{" + a + "}{" + b + "}=\\frac{" + c + "}{" + variable + "}",
  };
}

export function equationSides(source: string) {
  const ratio = proportion(source);
  return ratio ? [ratio.left, ratio.right] : source.split("=");
}
