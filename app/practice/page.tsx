import { notFound } from "next/navigation";
import AdaptivePractice from "./AdaptivePractice";

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<{ misconceptionId?: string; from?: string; topic?: string }>;
}) {
  const params = await searchParams;
  if (!params.misconceptionId && !params.topic && params.from !== "workspace") {
    notFound();
  }
  return (
    <AdaptivePractice
      misconceptionId={params.misconceptionId ?? ""}
      topic={params.topic ?? ""}
    />
  );
}
