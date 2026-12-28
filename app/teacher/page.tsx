"use client";
import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { localMath, useLanguage } from "../locale";
import { skills } from "../../lib/taxonomy";
import { Tour } from "../Tour";
import { Export, Warmup } from "./Tools";
import { SampleJourney } from "./SampleJourney";
import { useApi } from "../shared";
import type { analytics } from "../../lib/db";
import {
  clearLiveTelemetry,
  getLiveTelemetry,
  subscribeLiveTelemetry,
  type LiveTelemetryEvent,
} from "../../lib/live-telemetry";

function mergeLiveTelemetry(
  base: Awaited<ReturnType<typeof analytics>>,
  events: LiveTelemetryEvent[],
): Awaited<ReturnType<typeof analytics>> {
  if (!events.length) return base;
  const counts = new Map<number, { count: number; resolved: number }>();
  for (const r of base.rank) {
    counts.set(r.skill, { count: r.n, resolved: 0 });
  }
  const baseClassified = base.rank.reduce((s, r) => s + r.n, 0);
  const baseResolvedCount = base.rate === null ? 0 : Math.round((base.rate / 100) * baseClassified);
  let newMistakes = 0;
  let liveResolved = 0;
  for (const ev of events) {
    if (ev.resolved) {
      liveResolved++;
      continue;
    }
    const prev = counts.get(ev.skill) ?? { count: 0, resolved: 0 };
    counts.set(ev.skill, {
      count: prev.count + 1,
      resolved: prev.resolved,
    });
    newMistakes++;
  }
  const classifiedTotal = baseClassified + newMistakes;
  const total = base.total + newMistakes;
  const rank = Array.from(counts.entries())
    .map(([skill, entry]) => ({
      skill,
      name: skills[skill]?.[0] ?? "Other",
      n: entry.count,
      pct: classifiedTotal > 0 ? Math.round((entry.count / classifiedTotal) * 100) : 0,
    }))
    .sort((a, b) => b.n - a.n);
  const rate =
    classifiedTotal > 0
      ? Math.min(100, Math.round(((baseResolvedCount + liveResolved) / classifiedTotal) * 100))
      : null;
  return { ...base, total, rank, rate };
}

export default function Teacher() {
  const { l, es, tr } = useLanguage();
  const { code, judge, run, busy, notice, ready } = useApi(),
    [rawData, set] = useState<Awaited<ReturnType<typeof analytics>>>(),
    [liveEvents, setLiveEvents] = useState<LiveTelemetryEvent[]>([]),
    [items, show] = useState<{ latex: string; question: string; skillName?: string }[]>([]);
  useEffect(() => {
    if (!ready) return;
    set(undefined);
    show([]);
    run("teacher/analytics", {}, set);
    setLiveEvents(getLiveTelemetry(code));
    return subscribeLiveTelemetry(() => setLiveEvents(getLiveTelemetry(code)));
  }, [ready, code]);
  const data = rawData ? mergeLiveTelemetry(rawData, liveEvents) : undefined;
  return (
    <>
      {judge && (
        <Tour step={3} done={items.length > 0}>
          {items.length ? (
            <a href="/impact">{l("Explore impact", "Ver impacto")}</a>
          ) : (
            <button
              disabled={busy || !data?.rank.length}
              className="primary"
              onClick={() =>
                run("teacher/warmup", {}, (r) => {
                  show(r.items);
                  requestAnimationFrame(() =>
                    document.getElementById("warmup")?.scrollIntoView(),
                  );
                })
              }
            >
              {l("Create activity", "Crear actividad")}
            </button>
          )}
        </Tour>
      )}
      <div className="row">
        <div>
          <h1>{l("Class insights", "Resumen de la clase")}</h1>
          <p>
            {code} ·{" "}
            {l(
              "Class submissions · Last 7 days",
              "Entregas de la clase · Últimos siete días",
            )}
          </p>
        </div>
        {data && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {liveEvents.length > 0 && (
              <span
                role="status"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 12px",
                  borderRadius: 999,
                  fontSize: 13,
                  fontWeight: 700,
                  background: "#edf7f1",
                  border: "1px solid #1f5f46",
                  color: "#13412f",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: "#1f9d63",
                    display: "inline-block",
                  }}
                />
                {l(`Live Activity · +${liveEvents.length}`, `Actividad en vivo · +${liveEvents.length}`)}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                clearLiveTelemetry();
                setLiveEvents([]);
              }}
            >
              {l("Reset Sample Data", "Reiniciar datos de ejemplo")}
            </button>
            <Export data={data} code={code} />
          </div>
        )}
      </div>
      <div className="teacher-meta">
        <a className="profile-text-link" href="/review">
          {l(
            "Can you spot when the model needs a teacher? Try a blind review →",
            "¿Cuándo necesita ayuda el modelo? Prueba la revisión a ciegas →",
          )}
        </a>
        {data?.temporary && !judge && (
          <small>
            {l(
              "Temporary sample data · resets when the server restarts",
              "Datos de muestra temporales · se reinician al reiniciar el servidor",
            )}
          </small>
        )}
        {code === "DEMO" && (!judge || !data?.sampleEvent) && (
          <small>
            {l(
              "Sample class · Includes synthetic submissions",
              "Clase de ejemplo · Incluye entregas simuladas",
            )}
          </small>
        )}
      </div>
      {judge && data?.sampleEvent && <SampleJourney event={data.sampleEvent} />}
      {notice}
      {data && (
        <>
          {data.unclassified > 0 && (
            <p>
              {l("Unclassified diagnoses", "Diagnósticos sin clasificar")} ·{" "}
              {data.unclassified}
            </p>
          )}
          <div className="grid md:grid-cols-3 gap-4 my-6">
            {[
              "Weekly diagnoses",
              "Top misconception",
              "Self-resolution rate",
            ].map((k, i) => (
              <section key={k} className="card teacher-kpi">
                <p>
                  {es
                    ? [
                        "Diagnósticos semanales",
                        "Error más frecuente",
                        "Tasa de autocorrección",
                      ][i]
                    : k}
                </p>
                <h2>
                  {
                    [
                      data.total,
                      tr(data.rank[0]?.name || "—"),
                      data.rate === null ? "—" : data.rate + "%",
                    ][i]
                  }
                </h2>
                {i === 2 && <small>{l("Verified corrections among classified mistakes", "Correcciones verificadas entre los errores clasificados")}</small>}
              </section>
            ))}
          </div>
          {!data.rank.length ? <section className="card">
            <h2>{data.total === 0 ? l("No work checked this week", "Aún no hay revisiones esta semana") :
              l("No classified mistakes this week", "No hay errores clasificados esta semana")}</h2>
            <p>{l("The charts and warm-up appear once a checked step matches a specific pattern.", "Los gráficos y la actividad aparecerán cuando un paso revisado coincida con un patrón específico.")}</p>
          </section> : <div className="split">
            <section className="card">
              <h2>{l("Top class misconceptions", "Errores frecuentes")}</h2>
              <p>
                {l(
                  "Count and share of weekly submissions",
                  "Número y porcentaje de entregas semanales",
                )}
              </p>
              <ResponsiveContainer width="100%" height={290}>
                <BarChart
                  data={data.rank.slice(0, 5)}
                  layout="vertical"
                  margin={{ right: 56, left: 4 }}
                >
                  <XAxis type="number" hide domain={[0, 100]} />
                  <YAxis
                    dataKey="name"
                    tickFormatter={tr}
                    type="category"
                    width={142}
                    tick={{ fontSize: 12 }}
                  />
                  <Bar
                    dataKey="pct"
                    fill="var(--blue)"
                    radius={5}
                    barSize={21}
                    label={{
                      position: "right",
                      fontSize: 12,
                      formatter: (value: unknown) => `${value ?? 0}%`,
                    }}
                  />
                  <Tooltip
                    labelFormatter={(label) => tr(String(label ?? ""))}
                    formatter={(value) => [`${value ?? 0}%`, l("Share", "Porcentaje")]}
                  />
                </BarChart>
              </ResponsiveContainer>
              <div className="teacher-bar-legend">
                {data.rank.slice(0, 5).map((r) => (
                  <small key={r.skill}>
                    {tr(r.name)} · {r.n} ({r.pct}%)
                  </small>
                ))}
              </div>
            </section>
            <section className="card">
              <h2>{l("Misconception trends", "Evolución de los errores")}</h2>
              <p>
                {l(
                  "Daily share of submissions · 14 days",
                  "Porcentaje diario de entregas · 14 días",
                )}
              </p>
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={data.trend}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="day" fontSize={11} />
                  <YAxis unit="%" width={42} fontSize={11} />
                  <Tooltip
                    formatter={(value, name) => [
                      value === null || value === undefined ? "—" : `${value}%`,
                      typeof name === "string" ? tr(name) : name,
                    ]}
                  />
                  <Legend />
                  {data.rank.slice(0, 3).map((r, i) => (
                    <Line
                      key={r.skill}
                      dataKey={r.name}
                      name={tr(r.name)}
                      stroke={["#285b4c", "#41549a", "#aa491b"][i]}
                      strokeDasharray={["", "7 3", "2 3"][i]}
                      strokeWidth={3}
                      dot={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </section>
          </div>}
          {data.rank[0] && (
            <section className="card actionCard mt-5">
              <small>
                {l("Suggested Classroom Action", "Intervención recomendada")}
              </small>
              <h2>
                {tr(data.rank[0].name)} · {data.rank[0].pct}%
              </h2>
              <p>
                {data.rank[0].n} {l("of", "de")} {data.total}{" "}
                {l(
                  "submissions this week. Start with a five-minute whiteboard check in pairs.",
                  "entregas esta semana. Dedica cinco minutos a trabajar en parejas en la pizarra.",
                )}
              </p>
              <b>
                {tr(skills[data.rank[0].skill][3])}{" "}
                {tr(skills[data.rank[0].skill][4])}
              </b>
            </section>
          )}
          {!!data.rank.length && <section id="warmup" className="card mt-5">
            <Warmup
              key={JSON.stringify(items) + es}
              items={items.map((item) => ({
                ...item,
                latex: localMath(item.latex, es),
                question: tr(item.question),
                skillName: item.skillName ? tr(item.skillName) : undefined,
              }))}
            />
            <button
              disabled={!data.rank.length || busy}
              className="primary mt-4"
              onClick={() => run("teacher/warmup", {}, (r) => show(r.items))}
            >
              {l("Generate warm-up", "Generar actividad")}
            </button>
          </section>}
        </>
      )}
    </>
  );
}
