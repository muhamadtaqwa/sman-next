"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import toast from "react-hot-toast";

export type FieldErrors = Record<string, string>;
type Payload = Record<string, unknown>;

export type RequestOptions = {
  replace?: boolean;
  preserveScroll?: boolean;
  refresh?: boolean;
  onSuccess?: (message?: string) => void;
  onRedirect?: (url: string) => void;
  onError?: (errors: FieldErrors) => void;
  onFinish?: () => void;
};

export function buildUrl(path: string, params: Payload = {}) {
  const url = new URL(path, location.origin);
  for (const [key, value] of Object.entries(params)) {
    if (value != null && value !== "") url.searchParams.set(key, String(value));
  }
  return url.pathname + url.search;
}

export function signalNavStart() {
  window.dispatchEvent(new Event("sman13:nav-start"));
}

async function sendAction(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  data: Payload,
  refresh: () => void,
  options: RequestOptions = {},
) {
  const multipart = Object.values(data).some((value) => value instanceof File);
  const form = new FormData();
  if (multipart) {
    for (const [key, value] of Object.entries(data)) {
      if (value != null) form.append(key, value instanceof File ? value : String(value));
    }
  }
  try {
    const response = await fetch("/api/actions" + path, {
      method,
      headers: multipart
        ? { "X-SMAN13-Action": "1" }
        : { "Content-Type": "application/json", "X-SMAN13-Action": "1" },
      body: method === "DELETE" ? undefined : multipart ? form : JSON.stringify(data),
    });
    const textBody = await response.text();
    let result: { message?: string; errors?: FieldErrors; redirect?: string } = {};
    if (textBody) {
      try {
        result = JSON.parse(textBody);
      } catch {
        result = { message: response.ok ? undefined : "Terjadi kesalahan pada server." };
      }
    }
    if (response.status === 401 && path !== "/login") {
      // Full reload intentional to clear in-memory client state on expired session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      location.assign("/login");
      return;
    }
    if (!response.ok) {
      const errors = result.errors ?? { form: result.message ?? "Permintaan gagal." };
      if (options.onError) options.onError(errors);
      else toast.error(Object.values(errors).join(" "));
      return;
    }
    options.onSuccess?.(result.message);
    if (result.redirect) {
      if (options.onRedirect) options.onRedirect(result.redirect);
      else location.assign(result.redirect);
    } else {
      if (!options.onSuccess && result.message) toast.success(result.message);
      if (options.refresh !== false) {
        signalNavStart();
        refresh();
      }
    }
  } catch {
    const errors = { form: "Gagal menghubungi server." };
    if (options.onError) options.onError(errors);
    else toast.error(errors.form);
  } finally {
    options.onFinish?.();
  }
}

export function useAppRouter() {
  const router = useRouter();
  const refresh = useCallback(() => router.refresh(), [router]);

  const get = useCallback(
    (path: string | null, data: Payload = {}, options: RequestOptions = {}) => {
      if (!path) return;
      const target = buildUrl(path, data);
      if (target !== location.pathname + location.search) signalNavStart();
      if (options.replace) router.replace(target, { scroll: !options.preserveScroll });
      else router.push(target, { scroll: !options.preserveScroll });
    },
    [router],
  );

  const post = useCallback(
    (path: string, data: Payload = {}, options?: RequestOptions) =>
      sendAction("POST", path, data, refresh, options),
    [refresh],
  );

  const put = useCallback(
    (path: string, data: Payload = {}, options?: RequestOptions) =>
      sendAction("PUT", path, data, refresh, options),
    [refresh],
  );

  const remove = useCallback(
    (path: string, options?: RequestOptions) =>
      sendAction("DELETE", path, {}, refresh, options),
    [refresh],
  );

  return { get, post, put, delete: remove, refresh };
}

export function useActionForm<T extends Payload>(initial: T) {
  const router = useRouter();
  const defaults = useRef(initial);
  const [data, updateData] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [processing, setProcessing] = useState(false);

  function setData(next: T | ((previous: T) => T)): void;
  function setData<Key extends keyof T>(key: Key, value: T[Key]): void;
  function setData(key: keyof T | T | ((previous: T) => T), value?: T[keyof T]) {
    if (typeof key === "object" || typeof key === "function") updateData(key);
    else updateData((previous) => ({ ...previous, [key]: value }));
  }

  function reset(...keys: (keyof T)[]) {
    updateData((previous) =>
      keys.length
        ? { ...previous, ...Object.fromEntries(keys.map((key) => [key, defaults.current[key]])) }
        : defaults.current,
    );
    setErrors({});
  }

  function submit(method: "POST" | "PUT", path: string, options: RequestOptions = {}) {
    setProcessing(true);
    setErrors({});
    return sendAction(method, path, data, () => router.refresh(), {
      ...options,
      onError: (nextErrors) => {
        setErrors(nextErrors);
        options.onError?.(nextErrors);
      },
      onFinish: () => {
        setProcessing(false);
        options.onFinish?.();
      },
    });
  }

  return {
    data,
    setData,
    errors,
    processing,
    reset,
    clearErrors: () => setErrors({}),
    post: (path: string, options?: RequestOptions) => submit("POST", path, options),
    put: (path: string, options?: RequestOptions) => submit("PUT", path, options),
  };
}
