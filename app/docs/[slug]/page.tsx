import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DOCS, getDoc, readDoc } from "@/lib/docs";
import { Markdown } from "@/components/Markdown";

export function generateStaticParams() {
  return DOCS.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = getDoc(slug);
  return { title: doc ? `Flow - ${doc.title}` : "Flow - Docs" };
}

export default async function DocPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = getDoc(slug);
  const content = await readDoc(slug);
  if (!doc || content === null) notFound();

  return (
    <main className="mx-auto max-w-[760px] px-5 py-10 sm:px-8">
      <Link href="/docs" className="flow-press mb-8 inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-500 hover:text-[#111]">
        <ArrowLeft size={16} strokeWidth={2} /> เอกสารทั้งหมด
      </Link>

      <article className="flow-rise">
        <Markdown>{content}</Markdown>
      </article>

      <footer className="mt-12 border-t-[1.5px] border-[var(--flow-ink)] pt-4 text-xs text-neutral-400">
        Flow · ทีม CAIRO · HacKaTech 2569 - <span className="font-grotesk">/docs/{doc.slug}</span>
      </footer>
    </main>
  );
}
