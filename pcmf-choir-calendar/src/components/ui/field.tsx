"use client";

import {
  cloneElement, isValidElement, useId,
  type ReactElement, type ReactNode, type SelectHTMLAttributes,
  type InputHTMLAttributes, type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

interface FieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({ label, htmlFor, error, hint, required, children, className }: FieldProps) {
  const generatedId = useId();
  const element = isValidElement(children) ? children as ReactElement<Record<string, unknown>> : null;
  const existingProps = element?.props ?? {};
  const controlId = htmlFor ?? (typeof existingProps.id === "string" ? existingProps.id : generatedId);
  const messageId = `${controlId}-message`;
  const message = error ?? hint;
  const existingDescribedBy = existingProps["aria-describedby"];
  const control = element
    ? cloneElement(element, {
      id: controlId,
      "aria-describedby": message
        ? [existingDescribedBy, messageId].filter(Boolean).join(" ")
        : existingDescribedBy,
      "aria-invalid": error ? true : existingProps["aria-invalid"],
      "aria-required": required ? true : existingProps["aria-required"],
    })
    : children;

  return (
    <div className={className}>
      <label className="field-label" htmlFor={controlId}>
        {label}
        {required ? <><span className="ml-1 text-danger" aria-hidden="true">*</span><span className="sr-only"> (required)</span></> : null}
      </label>
      {control}
      {message ? (
        <p
          id={messageId}
          className={cn("mt-1.5 text-xs", error ? "font-medium text-danger" : "text-faint")}
          role={error ? "alert" : undefined}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn("field-input", className)} />;
}

export function SelectInput({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cn("field-input cursor-pointer pr-8", className)}>
      {children}
    </select>
  );
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn("field-input min-h-24 resize-y", className)} />;
}
