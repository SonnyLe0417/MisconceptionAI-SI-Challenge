import type { Metadata } from "next";
import Workspace from "../Workspace";

export const metadata: Metadata = {
  title: "Worksheet checker",
};

export default function WorkspacePage() {
  return <Workspace />;
}
