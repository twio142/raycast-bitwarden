import { UriMatch } from "~/types/vault";
import { matchesAnyUri, matchesUri } from "~/utils/uriMatch";

const page = "https://login.example.co.uk:8443/signin?next=/home";

describe("matchesUri", () => {
  it("defaults to base domain when match is null", () => {
    expect(matchesUri(page, { match: null, uri: "https://example.co.uk" })).toBe(true);
    expect(matchesUri(page, { match: null, uri: "example.co.uk" })).toBe(true);
    expect(matchesUri(page, { match: null, uri: "https://other.co.uk" })).toBe(false);
  });

  it("does not match lookalike domains by substring", () => {
    expect(matchesUri("https://github.com", { match: null, uri: "https://github.com.evil.io" })).toBe(false);
    expect(matchesUri("https://notgithub.com", { match: null, uri: "https://github.com" })).toBe(false);
  });

  it("falls back to hostname for localhost and IPs", () => {
    expect(matchesUri("http://localhost:3000/x", { match: UriMatch.BASE_DOMAIN, uri: "localhost" })).toBe(true);
    expect(matchesUri("http://192.168.1.1/", { match: UriMatch.BASE_DOMAIN, uri: "192.168.1.2" })).toBe(false);
  });

  it("host compares hostname and port", () => {
    expect(matchesUri(page, { match: UriMatch.HOST, uri: "https://login.example.co.uk:8443" })).toBe(true);
    expect(matchesUri(page, { match: UriMatch.HOST, uri: "https://login.example.co.uk" })).toBe(false);
    expect(matchesUri(page, { match: UriMatch.HOST, uri: "https://example.co.uk:8443" })).toBe(false);
  });

  it("starts with, exact, and regex compare the full URL", () => {
    expect(matchesUri(page, { match: UriMatch.STARTS_WITH, uri: "https://login.example.co.uk:8443/sign" })).toBe(true);
    expect(matchesUri(page, { match: UriMatch.EXACT, uri: page })).toBe(true);
    expect(matchesUri(page, { match: UriMatch.EXACT, uri: "https://login.example.co.uk:8443/signin" })).toBe(false);
    expect(matchesUri(page, { match: UriMatch.REGULAR_EXPRESSION, uri: "^https://[^/]+\\.example\\.co\\.uk" })).toBe(
      true
    );
    expect(matchesUri(page, { match: UriMatch.REGULAR_EXPRESSION, uri: "([" })).toBe(false);
  });

  it("never matches when set to never or uri is empty", () => {
    expect(matchesUri(page, { match: UriMatch.NEVER, uri: "https://example.co.uk" })).toBe(false);
    expect(matchesUri(page, { match: null, uri: null })).toBe(false);
  });
});

describe("matchesAnyUri", () => {
  it("is true when any uri matches", () => {
    expect(
      matchesAnyUri(page, [
        { match: UriMatch.NEVER, uri: "https://example.co.uk" },
        { match: null, uri: "https://example.co.uk" },
      ])
    ).toBe(true);
    expect(matchesAnyUri(page, undefined)).toBe(false);
  });
});
