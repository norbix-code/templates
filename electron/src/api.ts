// The browser talks only to the shop's own server (/api/…), never to Norbix:
// the server holds the API key and checks every price and every stock count.

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** The shop's language, sent with every request (the server answers in it). */
let language = 'lt';
export const setApiLanguage = (lang: string) => {
  language = lang;
};

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'X-Shop-Language': language,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new ApiError(
      response.status,
      data.error ?? 'Something went wrong. Please try again.',
    );
  return data as T;
}
