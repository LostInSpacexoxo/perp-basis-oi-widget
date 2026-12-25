import { parse } from "lossless-json";

// Keep numeric response codes and array indexes as numbers. Preserve decimal
// literals and large integers at the SDK transport boundary before JSON rounds them.
export const network = {
  timeout: 8000,
  transformResponse: [
    (body: string) =>
      parse(body, null, (raw) =>
        /^-?\d+$/.test(raw) && Number.isSafeInteger(Number(raw))
          ? Number(raw)
          : raw,
      ),
  ],
};
export async function optional<T>(read: () => Promise<T>) {
  try {
    return await read();
  } catch {
    return null;
  }
}
export function once<T>(read: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  return () => (pending ??= read());
}
export function requireMarket<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("Perpetual market data unavailable");
  return value;
}
