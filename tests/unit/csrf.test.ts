import { crossSiteRejection } from "../../lib/auth/csrf";

const json = { "content-type": "application/json" };

describe("crossSiteRejection", () => {
  it("allows safe methods", () => {
    expect(crossSiteRejection("GET", "/api/accounts", new Headers({ "sec-fetch-site": "cross-site" }))).toBeNull();
  });

  it("allows a same-origin JSON request", () => {
    expect(crossSiteRejection("POST", "/api/accounts", new Headers({ ...json, "sec-fetch-site": "same-origin" }))).toBeNull();
  });

  it("blocks a cross-site or same-site request that changes data", () => {
    expect(crossSiteRejection("POST", "/api/users", new Headers({ ...json, "sec-fetch-site": "cross-site" }))?.status).toBe(403);
    expect(crossSiteRejection("DELETE", "/api/users/1", new Headers({ "sec-fetch-site": "same-site" }))?.status).toBe(403);
  });

  it("blocks a form-encoded body", () => {
    const headers = new Headers({ "content-type": "application/x-www-form-urlencoded" });
    expect(crossSiteRejection("POST", "/api/auth/logout", headers)?.status).toBe(415);
  });

  it("allows a request with no body and no fetch metadata", () => {
    expect(crossSiteRejection("POST", "/api/auth/logout", new Headers())).toBeNull();
  });

  it("skips the public API", () => {
    expect(crossSiteRejection("POST", "/api/v1/accounts", new Headers({ "sec-fetch-site": "cross-site" }))).toBeNull();
  });
});
