import { afterEach, describe, expect, it, vi } from "vitest";
import { useImperativeHandle, type Ref } from "react";
import { render, renderHook } from "@testing-library/react";

const getResponsePromise = vi.fn<() => Promise<string>>();
const reset = vi.fn();

vi.mock("@marsidev/react-turnstile", () => ({
  Turnstile: ({ ref }: { ref: Ref<unknown> }) => {
    useImperativeHandle(ref, () => ({ getResponsePromise, reset }));
    return <div data-testid="turnstile" />;
  },
}));

// SITE_KEY is read once at module load, so each case imports a fresh copy
// after stubbing the env.
const loadHook = async (siteKey: string) => {
  vi.stubEnv("VITE_TURNSTILE_SITE_KEY", siteKey);
  vi.resetModules();
  return (await import("./useCaptcha")).useCaptcha;
};

/** Mount the widget so its ref is populated, as a page would. */
const mountCaptcha = async (siteKey: string) => {
  const useCaptcha = await loadHook(siteKey);
  const { result } = renderHook(() => useCaptcha());
  render(<>{result.current.widget}</>);
  return result.current;
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("useCaptcha", () => {
  it("renders nothing and passes no token without a site key", async () => {
    const useCaptcha = await loadHook("");
    const { result } = renderHook(() => useCaptcha());
    const action = vi.fn().mockResolvedValue("ok");

    expect(result.current.widget).toBeNull();
    await expect(result.current.withToken(action)).resolves.toBe("ok");
    expect(action).toHaveBeenCalledWith(undefined);
    expect(getResponsePromise).not.toHaveBeenCalled();
  });

  it("passes the solved token and resets the widget afterwards", async () => {
    getResponsePromise.mockResolvedValue("tok-1");
    const captcha = await mountCaptcha("site-key");
    const action = vi.fn().mockResolvedValue("ok");

    await expect(captcha.withToken(action)).resolves.toBe("ok");
    expect(action).toHaveBeenCalledWith("tok-1");
    expect(reset).toHaveBeenCalledOnce();
  });

  it("still resets when the action throws, so a retry gets a fresh token", async () => {
    getResponsePromise.mockResolvedValue("tok-1");
    const captcha = await mountCaptcha("site-key");

    await expect(
      captcha.withToken(() => Promise.reject(new Error("nope")))
    ).rejects.toThrow("nope");
    expect(reset).toHaveBeenCalledOnce();
  });

  it("sends the request tokenless when the challenge fails", async () => {
    getResponsePromise.mockRejectedValue(new Error("timeout"));
    const captcha = await mountCaptcha("site-key");
    const action = vi.fn().mockResolvedValue("ok");

    await captcha.withToken(action);
    expect(action).toHaveBeenCalledWith(undefined);
    expect(reset).toHaveBeenCalledOnce();
  });
});
