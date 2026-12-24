import type { Metadata } from "next";
import { Experience } from "./_home/Experience";

const title = "אחיה בוטמן";
const description = "תנו לי משהו שאתם עושים שוב ושוב. אני אהפוך אותו למערכת שעושה אותו בשבילכם.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/", languages: { he: "/", en: "/en" } },
  openGraph: { title, description, type: "website", url: "/", siteName: "ahiya.dev", locale: "he_IL" },
  twitter: { card: "summary_large_image", title, description },
};

export default function Page() {
  return <Experience lang="he" />;
}
