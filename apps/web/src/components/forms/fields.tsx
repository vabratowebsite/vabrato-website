import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

// Labeled form fields with visible labels and linked error text (WCAG 2.2 AA).

// www.vabrato.com fields: a single underline, Roboto 14px, a thicker underline
// when focused. The colours follow the panel the form sits on: dark text and a
// navy focus line on white, white text and a white focus line on navy (the
// listing page's tour card). Typed text must stay readable on both.
type Tone = "light" | "dark";

const controlBase =
  "mt-1 block w-full min-h-[44px] border-0 border-b bg-transparent px-0 py-2 font-body text-[14px] tracking-[0.02em] focus:border-b-2 focus:outline-none focus:ring-0";

const controlTone: Record<Tone, string> = {
  light: "border-[#a9a9a9] text-ink focus:border-navy",
  dark: "border-white/60 text-white caret-white focus:border-white",
};

const control = (tone: Tone = "light") => `${controlBase} ${controlTone[tone]}`;

interface FieldShell {
  label: string;
  name: string;
  error?: string;
  hint?: ReactNode;
  tone?: Tone;
}

function Shell({ label, name, error, hint, tone = "light", children }: FieldShell & { children: ReactNode }) {
  const labelColor = tone === "dark" ? "text-white" : "text-ink";
  return (
    <div className="font-body">
      <label htmlFor={`f-${name}`} className={`block text-[12px] font-normal uppercase tracking-[0.08em] ${tone === "dark" ? labelColor : "text-[#666]"}`}>
        {label}
      </label>
      {children}
      {hint && (
        <p id={`f-${name}-hint`} className={`mt-1 text-caption ${tone === "dark" ? "text-white/80" : "text-muted"}`}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`f-${name}-error`} className={`mt-1 text-caption font-medium ${tone === "dark" ? "text-white" : "text-red"}`}>
          {error}
        </p>
      )}
    </div>
  );
}

const describedBy = (name: string, error?: string, hint?: ReactNode) =>
  [hint ? `f-${name}-hint` : null, error ? `f-${name}-error` : null].filter(Boolean).join(" ") || undefined;

export function TextField({ label, name, error, hint, tone, ...rest }: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Shell label={label} name={name} error={error} hint={hint} tone={tone}>
      <input id={`f-${name}`} name={name} aria-invalid={error ? true : undefined} aria-describedby={describedBy(name, error, hint)} className={control(tone)} {...rest} />
    </Shell>
  );
}

export function TextArea({ label, name, error, hint, tone, ...rest }: FieldShell & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Shell label={label} name={name} error={error} hint={hint} tone={tone}>
      <textarea id={`f-${name}`} name={name} rows={4} aria-invalid={error ? true : undefined} aria-describedby={describedBy(name, error, hint)} className={control(tone)} {...rest} />
    </Shell>
  );
}

export function SelectField({
  label,
  name,
  error,
  hint,
  tone,
  children,
  ...rest
}: FieldShell & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <Shell label={label} name={name} error={error} hint={hint} tone={tone}>
      <select id={`f-${name}`} name={name} aria-invalid={error ? true : undefined} aria-describedby={describedBy(name, error, hint)} className={control(tone)} {...rest}>
        {children}
      </select>
    </Shell>
  );
}
