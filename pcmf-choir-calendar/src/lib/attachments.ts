export function safeAttachmentHref(href: string | undefined | null): string | null {
  if (!href) return null;
  if (/^(https?:\/\/|blob:|data:(image|application|text)\/)/i.test(href.trim())) return href;
  return null;
}
