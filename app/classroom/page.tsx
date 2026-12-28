import type { Metadata } from "next";
import Classroom from "./Classroom";

export const metadata: Metadata = {
  title: "Classroom",
};

export default function ClassroomPage() {
  return <Classroom />;
}
