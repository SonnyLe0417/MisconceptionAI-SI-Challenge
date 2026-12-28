"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "./locale";

export default function NotFoundView() {
  const { l } = useLanguage();
  return (
    <section className="card not-found-card" aria-labelledby="not-found-title">
      <small className="eyebrow">404</small>
      <h1 id="not-found-title">{l("Page not found", "Página no encontrada")}</h1>
      <p>
        {l(
          "That page isn’t available. Check a math worksheet or return home.",
          "Esa página no está disponible. Revisa una hoja de matemáticas o vuelve al inicio.",
        )}
      </p>
      <div className="actions">
        <Link className="primary" href="/workspace">
          {l("Open worksheet checker", "Abrir el verificador")}{" "}
          <ArrowRight aria-hidden="true" />
        </Link>
        <Link className="not-found-home" href="/">
          {l("Back to home", "Volver al inicio")}
        </Link>
      </div>
    </section>
  );
}
