import { cn } from "@/lib/utils";

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="fx-field">
      <span className="fx-label">{label}</span>
      {children}
      {error ? <span className="fx-help fx-help-error">{error}</span> : hint ? <span className="fx-help">{hint}</span> : null}
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const { invalid, className, ...rest } = props;
  return <input className={cn("fx-input w-full", invalid && "fx-input-error", className)} {...rest} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  const { invalid, className, ...rest } = props;
  return (
    <textarea
      className={cn("fx-input h-auto min-h-28 w-full py-3", invalid && "fx-input-error", className)}
      {...rest}
    />
  );
}
