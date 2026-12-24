import { Frank_Ruhl_Libre } from "next/font/google";

/* The Hebrew companion to Fraunces: a book face, not an interface face. */
export const ruhl = Frank_Ruhl_Libre({
  subsets: ["hebrew", "latin"],
  variable: "--font-ruhl",
  display: "swap",
});
