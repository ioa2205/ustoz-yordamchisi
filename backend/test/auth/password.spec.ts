import { describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { PasswordHasher } from "../../src/modules/auth/utils/password.js";
import { AuthService } from "../../src/modules/auth/auth.service.js";

const env = {
  get: vi.fn((key: string) => {
    const values: Record<string, unknown> = {
      ARGON2_MEMORY_KIB: 8 * 1024,
      ARGON2_ITERATIONS: 2,
      ARGON2_PARALLELISM: 1,
      ARGON2_PEPPER: "",
    };
    return values[key];
  }),
};

describe("PasswordHasher legacy migration", () => {
  it("verifies current Argon2id hashes", async () => {
    const hasher = new PasswordHasher(env as never);
    const hash = await hasher.hash("ValidPass!123");

    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(hasher.verify(hash, "ValidPass!123")).resolves.toBe(true);
    await expect(hasher.verify(hash, "wrong")).resolves.toBe(false);
  });

  it("verifies legacy bcrypt hashes without applying the Argon2 pepper", async () => {
    const hasher = new PasswordHasher(env as never);
    const hash = await bcrypt.hash("ValidPass!123", 4);

    expect(hasher.isLegacyBcryptHash(hash)).toBe(true);
    await expect(hasher.verify(hash, "ValidPass!123")).resolves.toBe(true);
  });

  it("upgrades a bcrypt hash after successful credential validation", async () => {
    const hasher = new PasswordHasher(env as never);
    const legacyHash = await bcrypt.hash("ValidPass!123", 4);
    const user = {
      id: "legacy-user",
      email: "legacy@example.com",
      passwordHash: legacyHash,
      status: "ACTIVE",
      deletedAt: null,
    };
    const users = {
      findByEmail: vi.fn().mockResolvedValue(user),
      setPasswordHash: vi.fn().mockResolvedValue(undefined),
    };
    const service = new AuthService(
      users as never,
      hasher,
      {} as never,
      {} as never,
      {} as never,
      env as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.validateUserCredentials("legacy@example.com", "ValidPass!123"),
    ).resolves.toBe(user);
    expect(users.setPasswordHash).toHaveBeenCalledOnce();
    expect(users.setPasswordHash.mock.calls[0]?.[1]).toMatch(/^\$argon2id\$/);
  });

  it("does not rewrite a current Argon2id hash during credential validation", async () => {
    const hasher = new PasswordHasher(env as never);
    const currentHash = await hasher.hash("ValidPass!123");
    const user = {
      id: "current-user",
      email: "current@example.com",
      passwordHash: currentHash,
      status: "ACTIVE",
      deletedAt: null,
    };
    const users = {
      findByEmail: vi.fn().mockResolvedValue(user),
      setPasswordHash: vi.fn().mockResolvedValue(undefined),
    };
    const service = new AuthService(
      users as never,
      hasher,
      {} as never,
      {} as never,
      {} as never,
      env as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await service.validateUserCredentials(
      "current@example.com",
      "ValidPass!123",
    );
    expect(users.setPasswordHash).not.toHaveBeenCalled();
  });
});
