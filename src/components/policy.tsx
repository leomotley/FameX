import type { PolicySection } from "@/lib/policies";

export function PolicyBody({ sections, contact }: { sections: PolicySection[]; contact?: string }) {
  return (
    <div className="mt-8 grid gap-10">
      {sections.map((section) => (
        <section key={section.heading}>
          <h2 className="h3">{section.heading}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="mt-3 text-ink-muted">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      {contact ? <p className="text-ink-muted">{contact}</p> : null}
    </div>
  );
}
