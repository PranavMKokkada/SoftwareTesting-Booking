import { request as playwrightRequest } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";

const requestMethods = new Set(["delete", "fetch", "get", "head", "patch", "post", "put"]);

export async function createVersionedApiContext(
  baseURL: string,
  extraHTTPHeaders: Record<string, string>
): Promise<APIRequestContext> {
  const context = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders });
  return new Proxy(context, {
    get(target, property) {
      const value = Reflect.get(target, property, target) as unknown;
      if (typeof value !== "function") return value;
      if (!requestMethods.has(String(property))) return value.bind(target);
      return (url: string | URL, ...args: unknown[]) => {
        const path = typeof url === "string" && url.startsWith("/") ? url.slice(1) : url;
        return value.call(target, path, ...args);
      };
    }
  });
}
