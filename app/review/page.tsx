import type { Metadata } from "next";
import { reviewDeck } from "../../lib/evaluation";
import Review from "./Review";

export const metadata: Metadata = {
  title: "Blind review",
};

export default async function Page() {
  return <Review cases={await reviewDeck()} />;
}
