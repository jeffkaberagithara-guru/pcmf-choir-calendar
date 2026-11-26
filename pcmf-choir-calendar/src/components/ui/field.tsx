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

const LABELABLE_TAGS = new Set(["button", "input", "meter", "output", "progress", "select", "textarea"]);
const LABELABLE_FLAG = "__pcmfFieldControl" as const;

export function isLabelableControl(type: unknown): boolean {
  if (typeof type === "string") return LABELABLE_TAGS.has(type);
  if (type && (typeof type === "function" || typeof type === "object")) {
    return (type as Record<string, unknown>)[LABELABLE_FLAG] === true;
  }
  return false;
}

function applyControlProps(node: ReactNode, props: Record<string, unknown>): { node: ReactNode; count: number } {
  if (!isValidElement(node)) return { node, count: 0 };
  const element = node as ReactElement<Record<string, unknown>>;
  if (isLabelableControl(element.type)) {
    return {
      node: cloneElement(element, {
        ...props,
        id: typeof element.props.id === "string" ? element.props.id : props.id,
      }),
      count: 1,
    };
  }
  const children = element.props.children as ReactNode;
  if (Array.isArray(children)) {
    let count = 0;
    const nextChildren = children.map((child) => {
      const result = applyControlProps(child, props);
      count += result.count;
      return result.node;
    });
    return count === 1
      ? { node: cloneElement(element, { children: nextChildren }), count: 1 }
      : { node, count };
  }
  const result = applyControlProps(children, props);
  return result.count === 1
    ? { node: cloneElement(element, { children: result.node }), count: 1 }
    : { node, count: result.count };
}

export function Field({ label, htmlFor, error, hint, required, children, className }: FieldProps) {
  const generatedId = useId();
  const element = isValidElement(children) ? children as ReactElement<Record<string, unknown>> : null;
  const existingProps = element?.props ?? {};
  const controlId = htmlFor ?? (typeof existingProps.id === "string" ? existingProps.id : generatedId);
  const labelId = `${controlId}-label`;
  const wantsLabelFor = Boolean(htmlFor) || isLabelableControl(element?.type);
  const messageId = `${controlId}-message`;
  const message = error ?? hint;
  const existingDescribedBy = existingProps["aria-describedby"];
  const describedBy = message
    ? [existingDescribedBy, messageId].filter(Boolean).join(" ")
    : existingDescribedBy;
  const ariaProps = {
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : existingProps["aria-invalid"],
    "aria-required": required ? true : existingProps["aria-required"],
  };
  const attached = applyControlProps(element, { ...ariaProps, id: controlId });
  const groupLabelled = !wantsLabelFor && attached.count !== 1;
  const control = element
    ? groupLabelled
      ? cloneElement(element, {
        role: existingProps.role ?? "group",
        "aria-labelledby": existingProps["aria-labelledby"] ?? labelId,
        ...ariaProps,
      })
      : attached.node
    : children;

  return (
    <div className={className}>
      <label className="field-label" id={groupLabelled ? labelId : undefined} htmlFor={groupLabelled ? undefined : controlId}>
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

Object.assign(TextInput, { [LABELABLE_FLAG]: true });
Object.assign(SelectInput, { [LABELABLE_FLAG]: true });
Object.assign(TextArea, { [LABELABLE_FLAG]: true });
