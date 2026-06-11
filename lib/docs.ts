import { readFile } from "fs/promises";
import path from "path";

export type DocMeta = {
  slug: string;
  title: string;
  desc: string;
  file: string;
};

// whitelist of readable reference docs under /docs (skips superpowers/ internals)
export const DOCS: DocMeta[] = [
  {
    slug: "changelog",
    title: "บันทึกการแก้ไข",
    desc: "แอปเปลี่ยนอะไรไปบ้าง เรียงจากใหม่ไปเก่า",
    file: "changelog.md",
  },
  {
    slug: "project-concept",
    title: "แนวคิดโปรเจกต์",
    desc: "ปัญหา · งานวิจัย · solution ของ Flow",
    file: "project-concept.md",
  },
  {
    slug: "submission-form",
    title: "ฟอร์มสมัคร HacKaTech",
    desc: "Project Document Template · Part A–M",
    file: "submission-form.md",
  },
  {
    slug: "feedback-finalize",
    title: "Feedback ก่อนส่งฟอร์ม",
    desc: "จุดที่ docx ยังไม่ตรง ต้องแก้ก่อนส่ง",
    file: "feedback-finalize.md",
  },
  {
    slug: "hackathon-brief",
    title: "รายละเอียดงาน HacKaTech",
    desc: "กติกา · Track · กำหนดการ · เกณฑ์คัดเลือก",
    file: "hackathon-brief.md",
  },
];

export function getDoc(slug: string): DocMeta | undefined {
  return DOCS.find((d) => d.slug === slug);
}

export async function readDoc(slug: string): Promise<string | null> {
  const doc = getDoc(slug);
  if (!doc) return null;
  const full = path.join(process.cwd(), "docs", doc.file);
  try {
    return await readFile(full, "utf-8");
  } catch {
    return null;
  }
}
