import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Editorial markdown renderer - Mono Editorial CI.
// Thai stays MiSans (body default); latin/number/code → Space Grotesk via .font-grotesk.
export function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => (
          <h1 className="mt-10 mb-3 text-3xl font-bold tracking-tight first:mt-0">{children}</h1>
        ),
        h2: ({ children }) => (
          <h2 className="mt-9 mb-3 border-t-[1.5px] border-[var(--flow-ink)] pt-5 text-xl font-bold">{children}</h2>
        ),
        h3: ({ children }) => (
          <h3 className="mt-6 mb-2 text-base font-bold">{children}</h3>
        ),
        p: ({ children }) => <p className="my-3 text-sm leading-relaxed text-neutral-700">{children}</p>,
        a: ({ children, href }) => (
          <a href={href} className="font-semibold text-[#111] underline decoration-[var(--flow-lime)] decoration-2 underline-offset-2">{children}</a>
        ),
        strong: ({ children }) => <strong className="font-semibold text-[#111]">{children}</strong>,
        ul: ({ children }) => <ul className="my-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-neutral-700 marker:text-[var(--flow-lime)]">{children}</ul>,
        ol: ({ children }) => <ol className="my-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-neutral-700 marker:font-semibold marker:text-neutral-400">{children}</ol>,
        li: ({ children }) => <li className="pl-1">{children}</li>,
        blockquote: ({ children }) => (
          <blockquote className="my-4 rounded-r-xl border-l-[3px] border-[var(--flow-lime)] bg-neutral-50 py-1 pl-4 pr-3 text-sm text-neutral-600">{children}</blockquote>
        ),
        code: ({ children }) => (
          <code className="font-grotesk rounded bg-neutral-100 px-1.5 py-0.5 text-[0.85em] text-[#111]">{children}</code>
        ),
        pre: ({ children }) => (
          <pre className="font-grotesk my-4 overflow-x-auto rounded-xl border-[1.5px] border-[var(--flow-ink)] bg-neutral-50 p-4 text-xs">{children}</pre>
        ),
        hr: () => <hr className="my-8 border-t border-dashed border-neutral-300" />,
        table: ({ children }) => (
          <div className="my-4 overflow-x-auto rounded-xl border-[1.5px] border-[var(--flow-ink)]">
            <table className="w-full border-collapse text-left text-sm">{children}</table>
          </div>
        ),
        thead: ({ children }) => <thead className="bg-[var(--flow-ink)] text-white">{children}</thead>,
        th: ({ children }) => <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide">{children}</th>,
        td: ({ children }) => <td className="border-t border-neutral-200 px-3 py-2 align-top text-neutral-700">{children}</td>,
      }}
    >
      {children}
    </ReactMarkdown>
  );
}
