import type { Metadata } from "next";
import { runBenchmark } from "../../lib/benchmark";
import Impact from "./Impact";
import Benchmark from "./Benchmark";

export const metadata: Metadata = {
  title: "Impact & evidence",
};

export default function ImpactPage() {
  return <Impact><Benchmark report={runBenchmark()} /></Impact>;
}
