import type { Metadata } from "next";
import { runBenchmark } from "../../lib/benchmark";
import Impact from "./Impact";
import Benchmark from "./Benchmark";
import { GuardrailLab } from "./GuardrailLab";

export const metadata: Metadata = {
  title: "Impact & evidence",
};

export default function ImpactPage() {
  return (
    <Impact>
      <Benchmark report={runBenchmark()} />
      <GuardrailLab />
    </Impact>
  );
}
