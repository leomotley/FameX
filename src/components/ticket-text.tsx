export function discordMentionIds(body: string) {
  return [...body.matchAll(/<@!?(\d{15,22})>/g)].map((match) => match[1]).filter((id): id is string => Boolean(id));
}

export function TicketText({ body, names }: { body: string; names: Record<string, string> }) {
  const parts = body.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`|\n|<@!?\d{15,22}>|<@&\d{15,22}>|<#\d{15,22}>)/g);
  return (
    <p className="plain-text whitespace-pre-wrap">
      {parts.map((part, index) => {
        if (!part) return null;
        if (part === "\n") return <br key={index} />;
        const mention = part.match(/^<@!?(\d{15,22})>$/);
        if (mention) {
          const name = names[mention[1]] || "Discord";
          return (
            <span key={index} className="mx-0.5 rounded bg-surface-raised px-1 font-medium text-ink">
              @{name}
            </span>
          );
        }
        if (/^<@&\d{15,22}>$/.test(part)) return <span key={index} className="font-medium">@role</span>;
        if (/^<#\d{15,22}>$/.test(part)) return <span key={index} className="font-medium">#channel</span>;
        if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
        if (part.startsWith("`") && part.endsWith("`")) return <code key={index} className="rounded bg-surface-raised px-1">{part.slice(1, -1)}</code>;
        return <span key={index}>{part}</span>;
      })}
    </p>
  );
}
