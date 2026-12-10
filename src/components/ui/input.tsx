import type { ComponentPropsWithRef } from "react";
import { cn } from "@/lib/utils/cn";

const BASE =
  "w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-ink-900 placeholder:text-slate-400 " +
  "transition-shadow focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-600/10 " +
  "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 " +
  "aria-[invalid=true]:border-rose-400 aria-[invalid=true]:focus:ring-rose-500/10";

export function Input({
  className,
  ...props
}: ComponentPropsWithRef<"input">) {
  return <input className={cn(BASE, "h-10", className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: ComponentPropsWithRef<"textarea">) {
  return (
    <textarea
      className={cn(BASE, "min-h-20 resize-y py-2 leading-relaxed", className)}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: ComponentPropsWithRef<"select">) {
  return (
    <select
      className={cn(BASE, "h-10 cursor-pointer pr-8", className)}
      {...props}
    >
      {children}
    </select>
  );
}
