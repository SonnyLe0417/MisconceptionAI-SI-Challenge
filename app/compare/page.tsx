import type { Metadata } from "next";
import { comparison } from "../../lib/comparison";
import Compare from "./Compare";

export const metadata: Metadata = {
  title: "Reasoning lab",
};

export default async function Page() {
  return <Compare {...await comparison()} />;
}
