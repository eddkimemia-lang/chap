"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Field } from "./Form";
import { SubmitButton } from "./SubmitButton";
import { ImageUploader } from "./ImageUploader";
import { PasswordInput } from "./PasswordInput";
import { RichTextEditor } from "./RichTextEditor";
import type { ActionState } from "@/lib/form";
import type { ButtonSize, ButtonVariant } from "./Button";
import { cn } from "@/lib/utils";

export type SchemaField = {
  name: string;
  label?: string;
  type: "text" | "email" | "tel" | "password" | "number" | "textarea" | "richtext" | "select" | "checkbox" | "hidden" | "datetime-local" | "date" | "url" | "images";
  defaultValue?: string | number | boolean | null;
  options?: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  required?: boolean;
  step?: string | number;
  min?: number;
  max?: number;
  rows?: number;
  full?: boolean;
  disabled?: boolean;
  /** For type="images": single image (default) or up to `maxImages` images. */
  single?: boolean;
  maxImages?: number;
};

/**
 * Schema-driven form bound to a server action with useActionState.
 * Server components pass a serialisable field list and a server action reference.
 */
export function SchemaForm({
  action,
  fields,
  submitLabel,
  pendingText,
  variant = "primary",
  size = "md",
  columns = 2,
  className,
  submitClassName,
  resetOnSuccess = false,
  refreshOnSuccess = true,
  footer,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  fields: SchemaField[];
  submitLabel: string;
  pendingText?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  columns?: 1 | 2;
  className?: string;
  submitClassName?: string;
  resetOnSuccess?: boolean;
  refreshOnSuccess?: boolean;
  footer?: React.ReactNode;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) formRef.current?.reset();
      if (refreshOnSuccess) router.refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {state && (
        <div
          role="status"
          className={cn(
            "rounded-xl px-4 py-2.5 text-sm font-medium",
            state.ok ? "border border-emerald-200 bg-emerald-50 text-emerald-800" : "border border-red-200 bg-red-50 text-red-800",
          )}
        >
          {state.message}
        </div>
      )}
      <div className={cn("grid gap-4", columns === 2 && "sm:grid-cols-2", className)}>
        {fields.map((f) => {
          if (f.type === "hidden") {
            return <input key={f.name} type="hidden" name={f.name} value={f.defaultValue === null || f.defaultValue === undefined ? "" : String(f.defaultValue)} />;
          }
          const span = columns === 2 && (f.full || f.type === "textarea" || f.type === "richtext" || f.type === "images") ? "sm:col-span-2" : "";
          const id = `f-${f.name}-${f.label ? f.label.replace(/\W+/g, "").slice(0, 8) : ""}`;
          const def = f.defaultValue === null || f.defaultValue === undefined ? undefined : String(f.defaultValue);

          if (f.type === "images") {
            return (
              <div key={f.name} className={span}>
                <ImageUploader
                  name={f.name}
                  label={f.label ?? "Images"}
                  hint={f.hint}
                  defaultValue={def ?? ""}
                  single={f.single ?? false}
                  maxImages={f.maxImages ?? 8}
                  disabled={f.disabled}
                />
              </div>
            );
          }

          if (f.type === "richtext") {
            return (
              <div key={f.name} className={span}>
                <RichTextEditor
                  name={f.name}
                  label={f.label ?? "Content"}
                  hint={f.hint}
                  defaultValue={def ?? ""}
                  required={f.required}
                  placeholder={f.placeholder}
                />
              </div>
            );
          }

          if (f.type === "checkbox") {
            return (
              <div key={f.name} className={span}>
                <label className="flex cursor-pointer items-start gap-2.5 text-sm font-semibold text-ink-800">
                  <input type="checkbox" name={f.name} defaultChecked={!!f.defaultValue} disabled={f.disabled} className="mt-0.5 h-4 w-4 rounded border-ink-300 accent-brand-600" />
                  <span>
                    {f.label}
                    {f.hint && <span className="mt-0.5 block text-xs font-normal text-ink-500">{f.hint}</span>}
                  </span>
                </label>
              </div>
            );
          }

          if (f.type === "select") {
            return (
              <Field key={f.name} label={f.label ?? f.name} htmlFor={id} hint={f.hint} required={f.required} className={span}>
                <select id={id} name={f.name} defaultValue={def ?? ""} required={f.required} disabled={f.disabled} className="input">
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
            );
          }

          if (f.type === "password") {
            return (
              <Field key={f.name} label={f.label ?? f.name} htmlFor={id} hint={f.hint} required={f.required} className={span}>
                <PasswordInput
                  id={id}
                  name={f.name}
                  defaultValue={def}
                  placeholder={f.placeholder}
                  required={f.required}
                  disabled={f.disabled}
                  autoComplete="new-password"
                />
              </Field>
            );
          }

          if (f.type === "textarea") {
            return (
              <Field key={f.name} label={f.label ?? f.name} htmlFor={id} hint={f.hint} required={f.required} className={span}>
                <textarea
                  id={id}
                  name={f.name}
                  rows={f.rows ?? 4}
                  defaultValue={def}
                  placeholder={f.placeholder}
                  required={f.required}
                  disabled={f.disabled}
                  className="input min-h-[96px]"
                />
              </Field>
            );
          }

          return (
            <Field key={f.name} label={f.label ?? f.name} htmlFor={id} hint={f.hint} required={f.required} className={span}>
              <input
                id={id}
                name={f.name}
                type={f.type}
                defaultValue={def}
                placeholder={f.placeholder}
                required={f.required}
                disabled={f.disabled}
                step={f.step}
                min={f.min}
                max={f.max}
                className="input"
              />
            </Field>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton variant={variant} size={size} pendingText={pendingText} className={submitClassName}>
          {submitLabel}
        </SubmitButton>
        {footer}
      </div>
    </form>
  );
}
