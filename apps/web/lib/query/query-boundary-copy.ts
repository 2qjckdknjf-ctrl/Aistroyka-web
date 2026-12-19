import { getEngineError } from "@/lib/engine/normalizeError";
import type { EngineError, EngineErrorKind } from "@/lib/engine/errors";
import { translateApiError } from "@/lib/i18n/api-error-messages";

type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

const ENGINE_KIND_KEY: Record<EngineErrorKind, string> = {
  rate_limited: "rateLimitExceededHint",
  circuit_open: "aiServiceTemporarilyLimited",
  timeout: "requestTimedOutTryAgain",
  budget_exceeded: "tokenBudgetExceededHint",
  security_blocked: "responseBlockedBySecurity",
  unauthorized: "unauthorizedSignInAgain",
  unknown: "somethingWentWrong",
};

function localizeEngineError(error: EngineError, tDetail: Translate): string {
  switch (error.kind) {
    case "rate_limited":
    case "circuit_open":
    case "timeout":
    case "budget_exceeded":
    case "security_blocked":
    case "unauthorized":
      return tDetail(ENGINE_KIND_KEY[error.kind]);
    case "unknown":
      return error.requestId ? tDetail("somethingWentWrongSeeRequestId") : tDetail("somethingWentWrong");
    default: {
      const exhaustive: never = error.kind;
      return exhaustive;
    }
  }
}

/** Localize QueryBoundary error copy while keeping backend English contracts. */
export function localizeQueryBoundaryError(
  error: unknown,
  tErr: Translate,
  tDetail: Translate
): string {
  const engineError = getEngineError(error);
  if (engineError) return localizeEngineError(engineError, tDetail);
  if (error instanceof Error) {
    if (error.message === "Failed to fetch") return tErr("genericLoadFailed");
    return translateApiError(error.message, tErr);
  }
  if (typeof error === "string") {
    if (error === "Failed to fetch") return tErr("genericLoadFailed");
    return translateApiError(error, tErr);
  }
  return tDetail("somethingWentWrong");
}
