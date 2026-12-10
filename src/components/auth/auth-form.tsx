"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { signInSchema, signUpSchema } from "@/lib/validation";

type Mode = "sign-in" | "sign-up";
type FieldErrors = Record<string, string | undefined>;

export function AuthForm({
  mode,
  next,
}: {
  mode: Mode;
  next?: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isSignUp = mode === "sign-up";
  const endpoint = isSignUp ? "/api/auth/sign-up" : "/api/auth/sign-in";

  function validate(): boolean {
    const schema = isSignUp ? signUpSchema : signInSchema;
    const payload = isSignUp ? { name, email, password } : { email, password };
    const parsed = schema.safeParse(payload);
    if (parsed.success) {
      setErrors({});
      return true;
    }
    const flat = parsed.error.flatten().fieldErrors as Record<
      string,
      string[] | undefined
    >;
    setErrors({
      name: flat.name?.[0],
      email: flat.email?.[0],
      password: flat.password?.[0],
    });
    return false;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!validate() || pending) return;

    setPending(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          isSignUp ? { name, email, password } : { email, password },
        ),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setFormError(data.error ?? "Something went wrong. Please try again.");
        setPending(false);
        return;
      }

      toast.success(isSignUp ? "Account created" : "Welcome back");
      const destination =
        next && next.startsWith("/") && !next.startsWith("//")
          ? next
          : "/dashboard";
      router.replace(destination);
      router.refresh();
    } catch {
      setFormError("Could not reach the server. Check your connection.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700"
        >
          {formError}
        </div>
      ) : null}

      {isSignUp ? (
        <Field label="Name" htmlFor="name" error={errors.name} required>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            placeholder="Ada Lovelace"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            disabled={pending}
          />
        </Field>
      ) : null}

      <Field label="Email" htmlFor="email" error={errors.email} required>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(errors.email)}
          disabled={pending}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={errors.password}
        hint={isSignUp ? "At least 10 characters" : undefined}
        required
      >
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={isSignUp ? "new-password" : "current-password"}
            placeholder="••••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(errors.password)}
            disabled={pending}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
      </Field>

      <Button type="submit" loading={pending} className="w-full" size="lg">
        {isSignUp ? "Create account" : "Sign in"}
      </Button>

      <p className="text-center text-[13px] text-slate-500">
        {isSignUp ? "Already have an account?" : "New to Confluence?"}{" "}
        <Link
          href={
            isSignUp
              ? "/sign-in"
              : "/sign-up"
          }
          className="font-medium text-brand-700 hover:text-brand-800 hover:underline"
        >
          {isSignUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
