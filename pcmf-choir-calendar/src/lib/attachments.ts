const ALLOWED_DATA_URL = /^data:(?:application\/(?:pdf|msword|vnd\.ms-excel|vnd\.openxmlformats-officedocument\.(?:spreadsheetml\.sheet|wordprocessingml\.document))|image\/(?:png|jpeg|webp)|text\/plain)(?:;base64)?,/i;

export function safeAttachmentHref(href: string | undefined | null): string | null {
  if (!href) return null;
  const value = href.trim();
  if (/^(https?:\/\/|blob:)/i.test(value) || ALLOWED_DATA_URL.test(value)) return value;
  return null;
}
