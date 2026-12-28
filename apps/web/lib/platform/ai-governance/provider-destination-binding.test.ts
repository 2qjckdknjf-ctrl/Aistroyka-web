import { describe, expect, it } from "vitest";
import {
  assertAiProviderDestinationBinding,
  ProviderDestinationBindingError,
} from "./provider-destination-binding";

describe("assertAiProviderDestinationBinding", () => {
  it("allows the approved OpenAI chat destination", () => {
    expect(() =>
      assertAiProviderDestinationBinding({
        provider: "openai",
        url: "https://api.openai.com/v1/chat/completions",
      })
    ).not.toThrow();
  });

  it("denies a changed OpenAI host before credential substitution", () => {
    expect(() =>
      assertAiProviderDestinationBinding({
        provider: "openai",
        url: "https://evil.example/v1/chat/completions",
      })
    ).toThrow(ProviderDestinationBindingError);
  });

  it("denies http even on the approved host", () => {
    expect(() =>
      assertAiProviderDestinationBinding({
        provider: "openai",
        url: "http://api.openai.com/v1/chat/completions",
      })
    ).toThrow(ProviderDestinationBindingError);
  });

  it("allows Gemini generate and upload paths on the approved host", () => {
    expect(() =>
      assertAiProviderDestinationBinding({
        provider: "gemini",
        url: "https://generativelanguage.googleapis.com/v1beta/models/gemini:generateContent",
      })
    ).not.toThrow();
    expect(() =>
      assertAiProviderDestinationBinding({
        provider: "gemini",
        url: "https://generativelanguage.googleapis.com/upload/v1beta/files",
      })
    ).not.toThrow();
  });

  it("denies an unparseable destination", () => {
    expect(() =>
      assertAiProviderDestinationBinding({
        provider: "anthropic",
        url: "not-a-url",
      })
    ).toThrow(ProviderDestinationBindingError);
  });

  it("denies an approved host with a non-default port", () => {
    expect(() =>
      assertAiProviderDestinationBinding({
        provider: "openai",
        url: "https://api.openai.com:8443/v1/chat/completions",
      })
    ).toThrow(ProviderDestinationBindingError);
  });

  it("denies an approved host path outside the provider prefix", () => {
    expect(() =>
      assertAiProviderDestinationBinding({
        provider: "openai",
        url: "https://api.openai.com/admin/keys",
      })
    ).toThrow(ProviderDestinationBindingError);
  });
});
