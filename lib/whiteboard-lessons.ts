export type BoardGuide =
  | "dots"
  | "lines"
  | "grid"
  | "area"
  | "fractions"
  | "number-line"
  | "axes"
  | "triangle";

export type WhiteboardLesson = {
  id: string;
  label: [en: string, es: string];
  topic: [en: string, es: string];
  prompt: [en: string, es: string];
  guide: BoardGuide;
  hints: [[en: string, es: string], [en: string, es: string], [en: string, es: string]];
};

export const WHITEBOARD_LESSONS: WhiteboardLesson[] = [
  {
    id: "distribute",
    label: ["Distribute", "Distribución"],
    topic: ["Algebra · Area model", "Álgebra · Modelo de área"],
    prompt: [
      "Use the area model to expand and solve: 3(x + 4) = 21",
      "Usa el modelo de área para expandir y resolver: 3(x + 4) = 21",
    ],
    guide: "area",
    hints: [
      [
        "Both boxes share the height 3 on the left.",
        "Ambos recuadros comparten la altura 3 a la izquierda.",
      ],
      [
        "Write the area inside each box: multiply 3 by x and 3 by +4.",
        "Escribe el área dentro de cada recuadro: multiplica 3 por x y 3 por +4.",
      ],
      [
        "Add the two box areas and set the sum equal to 21, then isolate x.",
        "Suma las dos áreas e iguala a 21; luego despeja x.",
      ],
    ],
  },
  {
    id: "fractions",
    label: ["Fractions", "Fracciones"],
    topic: ["Fractions · Equal parts", "Fracciones · Partes iguales"],
    prompt: [
      "Split the bars into equal pieces to add: 1/2 + 1/3",
      "Divide las barras en partes iguales para sumar: 1/2 + 1/3",
    ],
    guide: "fractions",
    hints: [
      [
        "Can you add halves and thirds before the pieces are the same width?",
        "¿Puedes sumar medios y tercios antes de que las partes tengan el mismo ancho?",
      ],
      [
        "Find a smaller piece size that fits evenly inside both 1/2 and 1/3.",
        "Busca un tamaño de parte igual que quepa exactamente tanto en 1/2 como en 1/3.",
      ],
      [
        "Count how many sixths are shaded in each bar, then add those counts.",
        "Cuenta cuántos sextos hay sombreados en cada barra y luego súmalos.",
      ],
    ],
  },
  {
    id: "number-line",
    label: ["Number line", "Recta numérica"],
    topic: ["Integers · Signed jumps", "Enteros · Saltos con signo"],
    prompt: [
      "Show jumps on the number line to find: −3 − (−5)",
      "Muestra saltos en la recta numérica para hallar: −3 − (−5)",
    ],
    guide: "number-line",
    hints: [
      [
        "Start at the dot on −3.",
        "Empieza en el punto en −3.",
      ],
      [
        "Subtracting a negative reverses direction: instead of going left, jump right.",
        "Restar un negativo invierte el sentido: en lugar de ir a la izquierda, salta a la derecha.",
      ],
      [
        "Count 5 unit jumps to the right from −3 and label where you land.",
        "Cuenta 5 saltos unitarios a la derecha desde −3 y marca dónde llegas.",
      ],
    ],
  },
  {
    id: "graph",
    label: ["Graph", "Gráfica"],
    topic: ["Linear functions", "Funciones lineales"],
    prompt: [
      "Plot at least 2 points and sketch the line: y = 2x − 1",
      "Marca al menos 2 puntos y traza la recta: y = 2x − 1",
    ],
    guide: "axes",
    hints: [
      [
        "Where does the line cross the y-axis when x = 0?",
        "¿Dónde cruza la recta el eje y cuando x = 0?",
      ],
      [
        "The slope is 2: for every 1 step right, move 2 steps up.",
        "La pendiente es 2: por cada 1 unidad a la derecha, sube 2 unidades.",
      ],
      [
        "Plot a third check point (for example x = 2) and connect all points with a straight line.",
        "Marca un tercer punto de comprobación (por ejemplo x = 2) y únelos con una línea recta.",
      ],
    ],
  },
  {
    id: "triangle",
    label: ["Geometry", "Geometría"],
    topic: ["Pythagorean theorem", "Teorema de Pitágoras"],
    prompt: [
      "Label the squares on each side to find hypotenuse c when a = 3 and b = 4",
      "Etiqueta los cuadrados de cada lado para hallar la hipotenusa c si a = 3 y b = 4",
    ],
    guide: "triangle",
    hints: [
      [
        "The hypotenuse c is always across from the right-angle square.",
        "La hipotenusa c siempre está frente al ángulo recto.",
      ],
      [
        "Compare the areas of squares built on sides a, b, and c — don’t just add a + b.",
        "Compara las áreas de los cuadrados sobre los lados a, b y c; no sumes simplemente a + b.",
      ],
      [
        "Compute a² and b², add them to get c², then take the square root.",
        "Calcula a² y b², súmalos para obtener c² y luego saca la raíz cuadrada.",
      ],
    ],
  },
];

export function drawBoardGuide(
  ctx: CanvasRenderingContext2D,
  guide: BoardGuide,
  width: number,
  height: number,
) {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  if (guide === "dots") {
    ctx.fillStyle = "#cfd6cf";
    for (let x = 28; x < width; x += 36) {
      for (let y = 28; y < height; y += 36) {
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (guide === "lines") {
    ctx.strokeStyle = "#d9e2ec";
    ctx.lineWidth = 2;
    for (let y = 76; y < height - 20; y += 64) {
      ctx.beginPath();
      ctx.moveTo(48, y);
      ctx.lineTo(width - 48, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "#e8c4c0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, 24);
    ctx.lineTo(96, height - 24);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (guide === "grid") {
    ctx.strokeStyle = "#dfe6df";
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Subtle background dots for visual lesson templates
  ctx.fillStyle = "#e4e9e4";
  for (let x = 28; x < width; x += 48) {
    for (let y = 28; y < height; y += 48) {
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.textBaseline = "middle";
  ctx.textAlign = "center";

  if (guide === "area") {
    const left = 190;
    const top = 110;
    const w1 = 420;
    const w2 = 380;
    const h = 230;
    ctx.fillStyle = "#f4f8f5";
    ctx.fillRect(left, top, w1 + w2, h);
    ctx.strokeStyle = "#365044";
    ctx.lineWidth = 4;
    ctx.strokeRect(left, top, w1 + w2, h);
    ctx.beginPath();
    ctx.moveTo(left + w1, top);
    ctx.lineTo(left + w1, top + h);
    ctx.stroke();

    ctx.fillStyle = "#1f3a2e";
    ctx.font = "700 42px system-ui, sans-serif";
    ctx.fillText("3", left - 48, top + h / 2);
    ctx.fillText("x", left + w1 / 2, top - 42);
    ctx.fillText("+ 4", left + w1 + w2 / 2, top - 42);

    ctx.font = "500 26px system-ui, sans-serif";
    ctx.fillStyle = "#6c7a72";
    ctx.fillText("3 · x = ?", left + w1 / 2, top + h / 2);
    ctx.fillText("3 · 4 = ?", left + w1 + w2 / 2, top + h / 2);

    ctx.textAlign = "left";
    ctx.fillStyle = "#5c6b63";
    ctx.font = "600 24px system-ui, sans-serif";
    ctx.fillText("Write your equation steps below:", left, 420);
    ctx.strokeStyle = "#cfd8d2";
    ctx.lineWidth = 2;
    for (let y = 490; y <= 650; y += 80) {
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(left + w1 + w2, y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (guide === "fractions") {
    const left = 190;
    const barW = 840;
    const barH = 96;
    const top1 = 110;
    const top2 = 280;

    // Top bar: 1/2
    ctx.fillStyle = "#d9eee4";
    ctx.fillRect(left, top1, barW / 2, barH);
    ctx.strokeStyle = "#365044";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(left, top1, barW, barH);
    ctx.beginPath();
    ctx.moveTo(left + barW / 2, top1);
    ctx.lineTo(left + barW / 2, top1 + barH);
    ctx.stroke();

    // Bottom bar: 1/3
    ctx.fillStyle = "#dce6f7";
    ctx.fillRect(left, top2, barW / 3, barH);
    ctx.strokeStyle = "#2b4270";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(left, top2, barW, barH);
    ctx.beginPath();
    ctx.moveTo(left + barW / 3, top2);
    ctx.lineTo(left + barW / 3, top2 + barH);
    ctx.moveTo(left + (2 * barW) / 3, top2);
    ctx.lineTo(left + (2 * barW) / 3, top2 + barH);
    ctx.stroke();

    ctx.fillStyle = "#1f3a2e";
    ctx.font = "700 34px system-ui, sans-serif";
    ctx.fillText("1/2", left - 62, top1 + barH / 2);
    ctx.fillStyle = "#243b6b";
    ctx.fillText("1/3", left - 62, top2 + barH / 2);

    // Combined empty bar guide below
    const top3 = 480;
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = "#8a9991";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(left, top3, barW, barH);
    ctx.setLineDash([]);
    ctx.fillStyle = "#5c6b63";
    ctx.font = "600 24px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Cut into equal pieces and combine here:", left, 450);
    ctx.restore();
    return;
  }

  if (guide === "number-line") {
    const cy = 285;
    const left = 110;
    const right = width - 110;
    const step = (right - left) / 12;

    ctx.strokeStyle = "#2b3b34";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(left - 28, cy);
    ctx.lineTo(right + 28, cy);
    // Arrows
    ctx.moveTo(left - 12, cy - 12);
    ctx.lineTo(left - 28, cy);
    ctx.lineTo(left - 12, cy + 12);
    ctx.moveTo(right + 12, cy - 12);
    ctx.lineTo(right + 28, cy);
    ctx.lineTo(right + 12, cy + 12);
    ctx.stroke();

    ctx.font = "600 28px system-ui, sans-serif";
    for (let v = -6; v <= 6; v++) {
      const x = left + (v + 6) * step;
      ctx.strokeStyle = v === 0 ? "#2b3b34" : "#5a6962";
      ctx.lineWidth = v === 0 ? 4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(x, cy - 18);
      ctx.lineTo(x, cy + 18);
      ctx.stroke();

      ctx.fillStyle = "#2b3b34";
      ctx.fillText(v < 0 ? `−${Math.abs(v)}` : String(v), x, cy + 50);
    }

    // Start marker at -3
    const startX = left + (-3 + 6) * step;
    ctx.fillStyle = "#2b624a";
    ctx.beginPath();
    ctx.arc(startX, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "600 22px system-ui, sans-serif";
    ctx.fillText("Start (−3)", startX, cy - 42);

    ctx.textAlign = "left";
    ctx.fillStyle = "#5c6b63";
    ctx.font = "600 24px system-ui, sans-serif";
    ctx.fillText("Draw your jumps above the line, then write the answer below:", left, 470);
    ctx.strokeStyle = "#cfd8d2";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, 560);
    ctx.lineTo(right, 560);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (guide === "axes") {
    const cx = width / 2;
    const cy = height / 2;
    const unit = 72;

    // Grid lines
    ctx.strokeStyle = "#dde5df";
    ctx.lineWidth = 1.5;
    for (let gx = -6; gx <= 6; gx++) {
      const x = cx + gx * unit;
      ctx.beginPath();
      ctx.moveTo(x, cy - 4 * unit);
      ctx.lineTo(x, cy + 4 * unit);
      ctx.stroke();
    }
    for (let gy = -4; gy <= 4; gy++) {
      const y = cy - gy * unit;
      ctx.beginPath();
      ctx.moveTo(cx - 6 * unit, y);
      ctx.lineTo(cx + 6 * unit, y);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = "#25362f";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 6 * unit - 20, cy);
    ctx.lineTo(cx + 6 * unit + 20, cy);
    ctx.moveTo(cx, cy + 4 * unit + 20);
    ctx.lineTo(cx, cy - 4 * unit - 20);
    ctx.stroke();

    // Axis labels
    ctx.fillStyle = "#25362f";
    ctx.font = "700 26px system-ui, sans-serif";
    ctx.fillText("x", cx + 6 * unit + 40, cy);
    ctx.fillText("y", cx, cy - 4 * unit - 40);

    ctx.font = "500 20px system-ui, sans-serif";
    ctx.fillStyle = "#4c5c55";
    for (let gx = -6; gx <= 6; gx++) {
      if (gx === 0) continue;
      ctx.fillText(gx < 0 ? `−${Math.abs(gx)}` : String(gx), cx + gx * unit, cy + 26);
    }
    ctx.textAlign = "right";
    for (let gy = -4; gy <= 4; gy++) {
      if (gy === 0) continue;
      ctx.fillText(gy < 0 ? `−${Math.abs(gy)}` : String(gy), cx - 14, cy - gy * unit);
    }
    ctx.restore();
    return;
  }

  if (guide === "triangle") {
    const x0 = 190;
    const y0 = 510;
    const base = 360;
    const legH = 270;

    ctx.fillStyle = "#f2f7f4";
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + base, y0);
    ctx.lineTo(x0, y0 - legH);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#25362f";
    ctx.lineWidth = 4.5;
    ctx.lineJoin = "round";
    ctx.stroke();

    // Right angle square
    ctx.lineWidth = 3;
    ctx.strokeRect(x0, y0 - 36, 36, 36);

    ctx.fillStyle = "#1f3a2e";
    ctx.font = "700 34px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("a = 3", x0 - 24, y0 - legH / 2);
    ctx.textAlign = "center";
    ctx.fillText("b = 4", x0 + base / 2, y0 + 44);
    ctx.textAlign = "left";
    ctx.fillText("c = ?", x0 + base / 2 + 24, y0 - legH / 2 - 18);

    // Workspace lines on the right
    const wx = 660;
    ctx.fillStyle = "#5c6b63";
    ctx.font = "600 24px system-ui, sans-serif";
    ctx.fillText("Show your steps:", wx, 180);
    ctx.strokeStyle = "#cfd8d2";
    ctx.lineWidth = 2;
    for (let y = 260; y <= 580; y += 80) {
      ctx.beginPath();
      ctx.moveTo(wx, y);
      ctx.lineTo(width - 80, y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawPhotoBoard(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  layout: "side" | "overlay",
  width: number,
  height: number,
) {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;

  if (layout === "side") {
    // Framed photo pane on the left
    const px = 24;
    const py = 24;
    const pw = 516;
    const ph = 672;
    ctx.fillStyle = "#f8faf8";
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = "#cfd8d2";
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);

    if (iw > 0 && ih > 0) {
      const maxW = 492;
      const maxH = 648;
      const scale = Math.min(maxW / iw, maxH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = 36 + (maxW - dw) / 2;
      const dy = 36 + (maxH - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    // Lined workspace on the right
    ctx.fillStyle = "#5c6b63";
    ctx.font = "600 24px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Show your steps:", 576, 62);

    ctx.strokeStyle = "#d9e2ec";
    ctx.lineWidth = 2;
    for (let y = 130; y <= 650; y += 86) {
      ctx.beginPath();
      ctx.moveTo(576, y);
      ctx.lineTo(1168, y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Overlay mode: centered across the canvas for direct annotation on diagrams/graphs
  if (iw > 0 && ih > 0) {
    const maxW = 1152;
    const maxH = 672;
    const scale = Math.min(maxW / iw, maxH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = 24 + (maxW - dw) / 2;
    const dy = 24 + (maxH - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }
  ctx.restore();
}
