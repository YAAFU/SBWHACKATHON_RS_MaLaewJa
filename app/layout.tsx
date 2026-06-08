import { Space_Grotesk } from "next/font/google";
import "./globals.css";
const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["500","600","700"], variable: "--font-grotesk" });
export const metadata = { title: "Flow - คุมวันของคุณ", description: "ให้คนกรุงเทพคุมวันของตัวเอง" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="th" className={grotesk.variable}><body>{children}</body></html>);
}
