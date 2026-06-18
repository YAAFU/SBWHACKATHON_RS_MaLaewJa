import { Space_Grotesk } from "next/font/google";
import "./globals.css";
const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["500","600","700"], variable: "--font-grotesk" });
export const metadata = { title: "Flow - คุมวันของคุณ", description: "ให้คนกรุงเทพคุมวันของตัวเอง" };
// resize layout when the on-screen keyboard opens so bottom sheets sit above it (not hidden behind it)
export const viewport = { width: "device-width", initialScale: 1, interactiveWidget: "resizes-content" as const };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="th" className={grotesk.variable}><body>{children}</body></html>);
}
