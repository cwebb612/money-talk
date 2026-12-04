import { institutionUrlError, isHttpUrl } from "../../lib/utils/url";

describe("isHttpUrl", () => {
  it("accepts http and https URLs", () => {
    expect(isHttpUrl("https://bank.example.com/login")).toBe(true);
    expect(isHttpUrl("http://192.168.1.10")).toBe(true);
  });

  it("rejects script and data URLs", () => {
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("data:text/html,<script>")).toBe(false);
    expect(isHttpUrl("not a url")).toBe(false);
  });
});

describe("institutionUrlError", () => {
  it("allows an empty value", () => {
    expect(institutionUrlError(undefined)).toBeNull();
    expect(institutionUrlError("")).toBeNull();
  });

  it("rejects a non-http URL", () => {
    expect(institutionUrlError("javascript:alert(1)")).not.toBeNull();
  });
});
