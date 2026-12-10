import { describe, expect, it } from "vitest";
import { isBlockedHost } from "@/lib/uploads/network";

describe("isBlockedHost", () => {
  it("blocks loopback and local names", () => {
    for (const host of [
      "localhost",
      "LOCALHOST",
      "0.0.0.0",
      "api.localhost",
      "metadata.internal",
      "printer.local",
      "[::1]",
      "::",
    ]) {
      expect(isBlockedHost(host), host).toBe(true);
    }
  });

  it("blocks private, link-local, and reserved IPv4 ranges", () => {
    for (const host of [
      "10.0.0.1",
      "127.0.0.1",
      "169.254.169.254",
      "192.168.1.10",
      "172.16.0.1",
      "172.31.255.255",
      "100.64.0.1",
      "198.18.0.1",
      "224.0.0.1",
      "0.1.2.3",
      "::ffff:127.0.0.1",
    ]) {
      expect(isBlockedHost(host), host).toBe(true);
    }
  });

  it("blocks IPv6 unique-local and link-local ranges", () => {
    for (const host of ["fc00::1", "fd12:3456::1", "fe80::1"]) {
      expect(isBlockedHost(host), host).toBe(true);
    }
  });

  it("allows public hosts that merely start with f or have digits", () => {
    for (const host of [
      "example.com",
      "images.unsplash.com",
      "fcc.gov",
      "172.15.0.1",
      "172.32.0.1",
      "8.8.8.8",
      "2001:4860:4860::8888",
    ]) {
      expect(isBlockedHost(host), host).toBe(false);
    }
  });

  it("rejects an empty hostname", () => {
    expect(isBlockedHost("")).toBe(true);
  });
});
