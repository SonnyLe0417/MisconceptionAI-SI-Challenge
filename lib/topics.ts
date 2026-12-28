import { tourSamples } from "./taxonomy";

// Each prepared worksheet contains an unfinished attempt. The ordinary step
// checker decides what to flag, including after a learner edits the lines.
export const topicNames = [
  ["Numbers", "Números"],
  ["Fractions & ratios", "Fracciones y razones"],
  ["Algebra", "Álgebra"],
  ["Data & geometry", "Datos y geometría"],
];

type Topic = {
  title: [string, string];
  group: number;
  lines: string[];
  spanish?: string[];
};
export const topics: Topic[] = [
  {title:["Distribution","Distribución"],group:2, lines:tourSamples[0].slice(2)},
  {title:["Adding fractions","Suma de fracciones"],group:1,lines:tourSamples[1].slice(2)},
  {title:["Negative signs","Signos negativos"],group:0,lines:tourSamples[2].slice(2)},
  {title:["Order of operations","Orden de operaciones"],group:0,lines:["(6 + 2) + 4 × 3","8 + 4 × 3","12 × 3"]},
  {title:["Balanced equations","Equilibrio de ecuaciones"],group:2,lines:["3x + 7 = 25","3x = 18","x = 18"]},
  {title:["Combining terms","Combinar términos"],group:2,lines:["2x + 3", "5x"]},
  {title:["Powers with one base","Potencias de igual base"],group:2,lines:["3^2 × 3^3","3^6"]},
  {title:["Dividing by a fraction","División por una fracción"],group:1,lines:["12 ÷ (2/5)", "12 × (2/5)"]},
  {title:["Decimal places","Decimales"],group:0,lines:["14.26 + 0.8", "14.34"]},
  {title:["Percentages","Porcentajes"],group:1,lines:["15% × 80","15 × 80"]},
  {title:["Squaring a sum","Cuadrado de una suma"],group:2,lines:["(4 + 5)^2","4^2 + 5^2"]},
  {title:["Multiplying fractions","Multiplicar fracciones"],group:1,lines:["(3/5) × (2/7)","6/12"]},
  {title:["Absolute value","Valor absoluto"],group:0,lines:["8 + |2 − 9|","8 + |−7|","8 − 7"]},
  {title:["The mean","La media"],group:3,lines:["mean(4, 7, 10)","(4 + 7 + 10) / 2"],spanish:["media(4, 7, 10)","(4 + 7 + 10) / 2"]},
  {title:["Equivalent ratios","Razones equivalentes"],group:1,lines:["3 : 5 = 9 : y", "y = 11"]},
  {title:["Area and perimeter","Área y perímetro"],group:3,lines:["Area of a 7 by 4 rectangle","2 × (7 + 4)"],spanish:["Área de un rectángulo de 7 por 4","2 × (7 + 4)"]},
  {title:["Mental arithmetic","Cálculo mental"],group:0,lines:["(25 − 8) + 4","17 + 4","22"]},
];

export function sampleLines(index: number, es: boolean) {
  const prepared = tourSamples[index];
  if (prepared) return prepared.slice(2);
  const topic = topics[index - tourSamples.length];
  return topic && (es && topic.spanish || topic.lines);
}
