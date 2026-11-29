export function MaintenanceNotice({ message }: { message: string }) {
  return (
    <section className="mx-auto max-w-lg px-4 py-16">
      <h1 className="h1">FameX is closed</h1>
      <p className="mt-4 text-ink-muted">{message || "We'll be back soon. Sign in if you run the site."}</p>
    </section>
  );
}
