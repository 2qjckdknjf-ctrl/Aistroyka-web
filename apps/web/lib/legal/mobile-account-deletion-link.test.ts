import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const repoRoot = resolve(process.cwd(), "../..");

describe("mobile account deletion public link", () => {
  it("opens the localized public deletion instructions from shared legal helpers", () => {
    expect(readFileSync(resolve(repoRoot, "ios/Shared/Sources/Shared/ProductLegalLinks.swift"), "utf8")).toContain(
      'slug = "account-deletion"',
    );
    expect(
      readFileSync(resolve(repoRoot, "android/shared/src/main/java/ai/aistroyka/shared/ProductLegalLinks.kt"), "utf8"),
    ).toContain('Page.ACCOUNT_DELETION -> "account-deletion"');
  });

  it("exposes the public deletion instructions beside privacy and terms in all three apps", () => {
    expect(
      readFileSync(resolve(repoRoot, "ios/AiStroykaWorker/AiStroykaWorker/Views/ProfileOfflineSettingsView.swift"), "utf8"),
    ).toContain("deletionInstructionsTitle:");
    expect(
      readFileSync(resolve(repoRoot, "ios/AiStroykaManager/AiStroykaManager/Views/ManagerSettingsView.swift"), "utf8"),
    ).toContain("deletionInstructionsTitle:");
    expect(
      readFileSync(resolve(repoRoot, "ios/AiStroykaCustomer/AiStroykaCustomer/Views/CustomerProfileView.swift"), "utf8"),
    ).toContain("deletionInstructionsTitle:");
    expect(readFileSync(resolve(repoRoot, "ios/Shared/Sources/Shared/AccountComplianceSection.swift"), "utf8")).toContain(
      'identifier: "pilot_account_deletion_instructions"',
    );
    expect(
      readFileSync(resolve(repoRoot, "android/AiStroykaWorker/src/main/java/ai/aistroyka/worker/ui/AccountComplianceCard.kt"), "utf8"),
    ).toContain("pilot_account_deletion_instructions");
    expect(
      readFileSync(resolve(repoRoot, "android/AiStroykaManager/src/main/java/ai/aistroyka/manager/ui/AccountComplianceCard.kt"), "utf8"),
    ).toContain("pilot_account_deletion_instructions");
    expect(
      readFileSync(
        resolve(repoRoot, "android/AiStroykaCustomer/src/main/java/ai/aistroyka/customer/ui/AccountComplianceCard.kt"),
        "utf8",
      ),
    ).toContain("pilot_account_deletion_instructions");
  });
});
