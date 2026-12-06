"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { useRouter } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { Input, Button, Alert } from "@/components/ui";
import { AuthProviderButtons } from "@/components/auth/AuthProviderButtons";

import { toSafeRelativePath } from "@/lib/auth/password-recovery";

const SIGN_UP_TIMEOUT_MS = 15_000;

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("auth");
  const locale = useLocale();
  // Default post-signup destination is cabinet onboarding, not forced subscribe.
  const next = toSafeRelativePath(searchParams?.get("next"), "/dashboard");
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const localizedNext = /^\/(ru|en|es|it)(?=\/|$)/.test(next) ? next : `/${locale}${next}`;
      const emailRedirectTo = `${window.location.origin}/api/auth/callback?callback=${encodeURIComponent(`/${locale}/dashboard`)}&next=${encodeURIComponent(localizedNext)}`;
      const signUpPromise = supabase.auth.signUp({ email, password, options: { emailRedirectTo } });
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), SIGN_UP_TIMEOUT_MS)
      );
      const signUpResult = (await Promise.race([
        signUpPromise,
        timeoutPromise,
      ])) as Awaited<ReturnType<typeof supabase.auth.signUp>>;
      const err = signUpResult.error;
      if (err) {
        const msg = err.message?.toLowerCase() ?? "";
        if (msg.includes("invalid") && (msg.includes("credentials") || msg.includes("login"))) {
          setError(t("invalidCredentials"));
        } else if (msg.includes("email not confirmed") || msg.includes("confirm your email")) {
          setError(t("emailNotConfirmed"));
        } else {
          setError(t("defaultError"));
        }
        return;
      }
      if (signUpResult.data.session) {
        const nextPath = next;
        router.push(nextPath);
        return;
      }
      setMessage(t("checkEmail"));
      router.refresh();
    } catch (thrown) {
      const isTimeout = thrown instanceof Error && thrown.message === "timeout";
      setError(isTimeout ? t("requestTimedOut") : t("defaultError"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] min-h-screen items-center justify-center bg-aistroyka-bg-primary px-aistroyka-4 py-aistroyka-8 sm:py-aistroyka-12">
      <div className="w-full max-w-[400px]">
        <div className="card-elevated">
          <div className="mb-aistroyka-4 flex justify-center">
            <Image src="/brand/aistroyka-logo.png" alt={t("tagline")} width={140} height={48} className="h-12 w-auto object-contain" unoptimized />
          </div>
          <div className="mb-aistroyka-6 text-center sm:mb-aistroyka-8">
            <h1 className="text-aistroyka-title2 font-bold tracking-tight text-aistroyka-text-primary sm:text-aistroyka-title">{t("register")}</h1>
            <p className="mt-aistroyka-1 text-aistroyka-subheadline text-aistroyka-text-secondary">{t("tagline")}</p>
          </div>
          <p className="mb-5 text-sm text-aistroyka-text-secondary">{t("paidWorkspaceNotice")} <Link href="/pricing" className="underline">{t("viewPlans")}</Link></p>
          <AuthProviderButtons
            mode="register"
            nextPath={next}
            onContinueEmail={() => {
              document.getElementById("email-register-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          />
          <div className="my-4 h-px bg-aistroyka-border-subtle" />
          <form id="email-register-form" onSubmit={handleSubmit} className="space-y-aistroyka-5">
            <Input
              id="email"
              type="email"
              name="email"
              label={t("email")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              required
            />
            <Input
              id="password"
              type="password"
              name="password"
              label={t("password")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              required
              minLength={6}
            />
            {error && <Alert message={error} style="error" />}
            {message && <Alert message={message} style="success" />}
            <Button type="submit" loading={loading} disabled={loading} className="w-full">
              {loading ? t("creatingAccount") : t("registerButton")}
            </Button>
          </form>
          <p className="mt-aistroyka-6 text-center text-aistroyka-subheadline text-aistroyka-text-secondary">
            {t("alreadyHaveAccount")}{" "}
            <Link
              href={loginHref}
              className="font-medium text-aistroyka-accent hover:underline focus:outline-none focus:ring-2 focus:ring-aistroyka-accent focus:ring-offset-2 rounded-aistroyka-sm"
            >
              {t("logIn")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  const t = useTranslations("common");
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-sm px-aistroyka-4 py-aistroyka-8 text-center text-aistroyka-subheadline text-aistroyka-text-secondary">
          {t("loading")}
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
