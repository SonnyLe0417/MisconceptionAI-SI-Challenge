import { runBenchmark } from "../../lib/benchmark";
import Impact from "./Impact";
import Benchmark from "./Benchmark";

export default function ImpactPage() {
  return <Impact><Benchmark report={runBenchmark()} /></Impact>;
}
