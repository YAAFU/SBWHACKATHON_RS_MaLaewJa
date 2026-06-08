import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DOCS } from "@/lib/docs";

export const metadata = { title: "Flow - เอกสารอ้างอิง (Docs)" };

export default function DocsIndex() {
  return (
    <main className="mx-auto max-w-[820px] px-5 py-10 sm:px-8">
      <header className="mb-10">
        <Link href="/" className="font-grotesk text-3xl font-bold tracking-tight">
          flow<span className="text-[#9cc400]">_</span>
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">เอกสารอ้างอิง</h1>
        <p className="mt-2 max-w-md text-sm text-neutral-600">
          แนวคิด ปัญหา และข้อมูลการสมัคร HacKaTech ของทีม CAIRO รวมไว้ที่เดียว
        </p>
        <div className="mt-3 inline-block rounded-full border-[1.5px] border-[var(--flow-ink)] px-3 py-1 text-[11px] font-semibold uppercase tracking-widest">
          Docs
        </div>
      </header>

      <div className="flex flex-col gap-3">
        {DOCS.map((doc) => (
          <Link
            key={doc.slug}
            href={`/docs/${doc.slug}`}
            className="flow-press group flex items-center justify-between rounded-2xl border-[1.5px] border-[var(--flow-ink)] p-5 transition-colors hover:bg-neutral-50"
          >
            <div>
              <div className="text-lg font-bold">{doc.title}</div>
              <div className="mt-0.5 text-sm text-neutral-500">{doc.desc}</div>
            </div>
            <ArrowUpRight size={22} strokeWidth={1.8} className="shrink-0 text-neutral-400 transition-colors group-hover:text-[#111]" />
          </Link>
        ))}
      </div>

      <footer className="mt-12 border-t-[1.5px] border-[var(--flow-ink)] pt-4 text-xs text-neutral-400">
        Flow · ทีม CAIRO · HacKaTech 2569 - <span className="font-grotesk">/docs</span>
      </footer>
    </main>
  );
}
