import { getDomain } from "tldts";
import { UriMatch, Uris } from "~/types/vault";

/** Bitwarden's default when an item URI has no explicit match detection. */
const DEFAULT_URI_MATCH = UriMatch.BASE_DOMAIN;

function parseUrl(value: string): URL | undefined {
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `http://${value}`);
  } catch {
    return undefined;
  }
}

/** Registrable domain (e.g. `example.co.uk`), falling back to the hostname for IPs and `localhost`. */
function baseDomain(url: URL): string {
  return getDomain(url.hostname, { allowPrivateDomains: true }) ?? url.hostname;
}

/** Whether a single saved URI matches the given page URL, following Bitwarden's match detection rules. */
export function matchesUri(pageUrl: string, saved: Uris): boolean {
  const { uri } = saved;
  if (!uri) return false;

  const match = saved.match ?? DEFAULT_URI_MATCH;
  switch (match) {
    case UriMatch.NEVER:
      return false;
    case UriMatch.EXACT:
      return pageUrl === uri;
    case UriMatch.STARTS_WITH:
      return pageUrl.startsWith(uri);
    case UriMatch.REGULAR_EXPRESSION:
      try {
        return new RegExp(uri, "i").test(pageUrl);
      } catch {
        return false;
      }
    case UriMatch.HOST:
    case UriMatch.BASE_DOMAIN: {
      const page = parseUrl(pageUrl);
      const target = parseUrl(uri);
      if (!page || !target) return false;
      if (match === UriMatch.HOST) return page.host === target.host;
      return baseDomain(page) === baseDomain(target);
    }
    default:
      return false;
  }
}

/** Whether any of an item's saved URIs match the given page URL. */
export function matchesAnyUri(pageUrl: string, uris: Uris[] | undefined): boolean {
  return uris?.some((saved) => matchesUri(pageUrl, saved)) ?? false;
}
