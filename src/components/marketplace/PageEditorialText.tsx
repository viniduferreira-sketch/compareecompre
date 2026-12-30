/** Admin-written editorial text, already sanitized on the server, shown above a product list. */
export function PageEditorialText({ html }: { html: string }) {
  if (!html) return null;
  return <section aria-label="Sobre esta página" className="blog-prose mb-6 max-w-4xl rounded-lg border border-border bg-card p-5 text-sm text-foreground" dangerouslySetInnerHTML={{ __html: html }} />;
}
