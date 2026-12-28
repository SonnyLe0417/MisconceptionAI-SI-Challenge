import "@fontsource-variable/dm-sans";
import "@fontsource/caveat/600.css";
import "katex/dist/katex.min.css";
import "./style.css";
import "./profile.css";
import { AccountProvider } from "./AccountState";
import { Shell } from "./shared";
export const metadata = {
  title: {
    default: "MisconceptionAI | AI Shouldn't Do Students' Math — It Diagnoses How They Think",
    template: "%s | MisconceptionAI",
  },
  description:
    "Neuro-symbolic math diagnostics that isolate a student's first misstep, teach visually without leaking answers, and turn shared misconceptions into live classroom insights.",
  openGraph: {
    title: "MisconceptionAI — Diagnose How Students Think",
    description:
      "Check student reasoning one step at a time with exact symbolic verification, interactive visual bridges, correlation guardrails, and zero-PII classroom analytics.",
    type: "website",
    siteName: "MisconceptionAI",
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AccountProvider><Shell>{children}</Shell></AccountProvider>
      </body>
    </html>
  );
}
