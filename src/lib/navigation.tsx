"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import toast from "react-hot-toast";

type Errors = Record<string, string>;
type Payload = Record<string, unknown>;
type Options = {
  replace?: boolean;
  preserveScroll?: boolean;
  preserveState?: boolean;
  refresh?: boolean;
  onSuccess?: (message?: string) => void;
  onError?: (errors: Errors) => void;
  onFinish?: () => void;
};

const PageContext = createContext<Payload>({});
export { Link };

export function PageProvider({ props, children }: { props: Payload; children: ReactNode }) {
  return <PageContext.Provider value={props}>{children}</PageContext.Provider>;
}

export function usePage<Props extends Payload = Payload>() {
  return { props: useContext(PageContext) as Props, url: usePathname() };
}

async function mutate(method: string, path: string, data: Payload, options: Options = {}) {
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
      headers: multipart ? { "X-SMAN13-Action": "1" } : {
        "Content-Type": "application/json", "X-SMAN13-Action": "1",
      },
      body: method === "DELETE" ? undefined : multipart ? form : JSON.stringify(data),
    });
    const textBody = await response.text();
    let result: { message?: string; errors?: Errors; redirect?: string } = {};
    if (textBody) {
      try {
        result = JSON.parse(textBody);
      } catch {
        result = { message: response.ok ? undefined : "Terjadi kesalahan pada server." };
      }
    }
    if (response.status === 401 && path !== "/login") {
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
    if (result.redirect) location.assign(result.redirect);
    else {
      if (!options.onSuccess && result.message) toast.success(result.message);
      if (options.refresh !== false) window.dispatchEvent(new Event("sman13:refresh"));
    }
  } catch {
    const errors = { form: "Gagal menghubungi server." };
    if (options.onError) options.onError(errors);
    else toast.error(errors.form);
  } finally {
    options.onFinish?.();
  }
}

export const router = {
  post: (path: string, data: Payload = {}, options?: Options) => mutate("POST", path, data, options),
  put: (path: string, data: Payload = {}, options?: Options) => mutate("PUT", path, data, options),
  delete: (path: string, options?: Options) => mutate("DELETE", path, {}, options),
  get(path: string | null, data: Payload = {}, options: Options = {}) {
    if (!path) return;
    const url = new URL(path, location.origin);
    for (const [key, value] of Object.entries(data)) {
      if (value != null && value !== "") url.searchParams.set(key, String(value));
    }
    window.dispatchEvent(new CustomEvent("sman13:navigate", {
      detail: { url: url.pathname + url.search, replace: options.replace, scroll: !options.preserveScroll },
    }));
  },
};

export function useForm<T extends Payload>(initial: T) {
  const defaults = useRef(initial);
  const [data, updateData] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [processing, setProcessing] = useState(false);

  function setData(next: T | ((previous: T) => T)): void;
  function setData<Key extends keyof T>(key: Key, value: T[Key]): void;
  function setData(key: keyof T | T | ((previous: T) => T), value?: T[keyof T]) {
    if (typeof key === "object" || typeof key === "function") updateData(key);
    else updateData((previous) => ({ ...previous, [key]: value }));
  }

  function reset(...keys: (keyof T)[]) {
    updateData((previous) => keys.length
      ? { ...previous, ...Object.fromEntries(keys.map((key) => [key, defaults.current[key]])) }
      : defaults.current);
    setErrors({});
  }

  function submit(method: "POST" | "PUT", path: string, options: Options = {}) {
    setProcessing(true);
    setErrors({});
    return mutate(method, path, data, {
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
    data, setData, errors, processing, reset,
    clearErrors: () => setErrors({}),
    post: (path: string, options?: Options) => submit("POST", path, options),
    put: (path: string, options?: Options) => submit("PUT", path, options),
  };
}

