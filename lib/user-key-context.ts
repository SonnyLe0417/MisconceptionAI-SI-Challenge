import { AsyncLocalStorage } from "node:async_hooks";

export type UserApiKeyProvider = "gemini" | "openai";
export type ActiveUserApiKey = {
  provider: UserApiKeyProvider;
  key: string;
};

const userKeyStore = new AsyncLocalStorage<ActiveUserApiKey | undefined>();

export function currentUserApiKey(): ActiveUserApiKey | undefined {
  return userKeyStore.getStore();
}

export function runWithUserApiKey<T>(
  active: ActiveUserApiKey | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  return userKeyStore.run(active, fn);
}
