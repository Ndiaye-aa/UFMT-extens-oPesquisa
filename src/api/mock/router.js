// @ts-check
/**
 * @typedef {{ params: Record<string, string>, query: URLSearchParams, body: any, user: any }} Ctx
 * @typedef {{ method: string, path: string, public?: boolean, handle: (ctx: Ctx) => Promise<any> }} Route
 */

/** @param {string} pattern @param {string} path */
export function matchPath(pattern, path) {
  const p = pattern.split('/');
  const s = path.split('/');
  if (p.length !== s.length) return null;
  /** @type {Record<string, string>} */
  const params = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(s[i]);
    else if (p[i] !== s[i]) return null;
  }
  return params;
}
