import { useState } from "react";
import { AlertCircle, Eye, EyeOff, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getUserFriendlyError } from "@/lib/user-friendly-errors";
import logo from "@/assets/logo.svg";

export function LoginPage({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await onLogin({ email: email.trim().toLowerCase(), password });
    } catch (loginError) {
      setError(
        loginError?.response?.status === 401
          ? "Email or password is incorrect."
          : loginError?.response?.data?.message || getUserFriendlyError(loginError),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    // phones: the form sits near the top so the keyboard doesn't cover it; centred from sm up
    // short screens (sideways phone, or keyboard open) get a smaller logo and less spacing
    <main className="login-theme grid min-h-dvh items-start justify-items-center bg-background p-4 text-foreground pt-10 sm:items-center sm:pt-4 [@media(max-height:480px)]:py-3">
      <section className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-sm sm:p-8 [@media(max-height:480px)]:p-5">
        <header className="mb-7 flex flex-col items-center text-center [@media(max-height:480px)]:mb-4">
          <img src={logo} alt="" className="mb-4 size-14 mix-blend-multiply [@media(max-height:480px)]:mb-1 [@media(max-height:480px)]:size-9 [@media(max-height:360px)]:hidden" />
          <h1 className="mt-1 text-2xl font-semibold tracking-tight [@media(max-height:480px)]:text-xl">Sign in</h1>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4 [@media(max-height:480px)]:space-y-3">
          <Field>
            <FieldLabel htmlFor="login-email" className="text-base">Email</FieldLabel>
            <Input
              id="login-email"
              type="email"
              autoComplete="username"
              autoFocus
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isSubmitting}
              placeholder="you@example.com"
              className="h-10 bg-white md:text-base"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="login-password" className="text-base">Password</FieldLabel>
            <div className="relative">
              <Input
                id="login-password"
                type={isPasswordVisible ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                placeholder="Enter your password"
                className="h-10 bg-white pr-11 md:text-base"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 size-8 -translate-y-1/2 text-muted-foreground"
                aria-label={isPasswordVisible ? "Hide password" : "Show password"}
                aria-pressed={isPasswordVisible}
                disabled={isSubmitting}
                onClick={() => setIsPasswordVisible((visible) => !visible)}
              >
                {isPasswordVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
          </Field>

          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2 text-base text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}

          <Button type="submit" className="h-10 w-full text-base" disabled={isSubmitting}>
            {isSubmitting && <LoaderCircle className="animate-spin" aria-hidden="true" />}
            {isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </section>
    </main>
  );
}
