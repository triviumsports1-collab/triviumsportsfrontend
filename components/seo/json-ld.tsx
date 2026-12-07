/**
 * Serialises structured data into a <script type="application/ld+json">.
 * "<" is escaped so API-supplied text (e.g. a job description containing "</script>")
 * can never terminate the script element early.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
