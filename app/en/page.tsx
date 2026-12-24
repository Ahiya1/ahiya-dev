import type { Metadata } from "next";
import { Experience } from "../_home/Experience";

const title = "Ahiya Butman";
const description = "Give me something you do again and again. I’ll turn it into a system that does it for you.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/en", languages: { he: "/", en: "/en" } },
  openGraph: { title, description, type: "website", url: "/en", siteName: "ahiya.dev", locale: "en_US" },
  twitter: { card: "summary_large_image", title, description },
};

export default function Page() {
  return <Experience lang="en" />;
}
