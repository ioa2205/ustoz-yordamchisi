import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { decryptTokens } from "../../../backend/src/prisma/encryption.js";
import { topologicalSort } from "../src/dag.js";
import { transformIntegrations } from "../src/transforms/integrations.js";
import { TransformError } from "../src/transforms/helpers.js";
import { transformLibraryItem } from "../src/transforms/library.js";
import { transformPhoneVerification } from "../src/transforms/system.js";
import { transformUser } from "../src/transforms/users.js";

beforeAll(() => {
  process.env.NODE_ENV = "test";
  process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

describe("legacy transforms", () => {
  it("carries a legacy bcrypt password hash into User unchanged", () => {
    const passwordHash = "$2b$12$legacy";
    const result = transformUser({
      id: "user-1",
      email: "Teacher@Example.com",
      hashed_password: passwordHash,
      phone_number: "+998901234567",
      created_at: "2026-01-01T00:00:00",
      __profile: { full_name: "Teacher One", ui_language: "uz" },
    });

    expect(result.writes[0]?.data).toMatchObject({
      id: "user-1",
      email: "teacher@example.com",
      passwordHash,
      phoneE164: "+998901234567",
    });
    expect(result.writes[1]?.data).toMatchObject({
      userId: "user-1",
      fullName: "Teacher One",
    });
  });

  it("rejects invalid E.164 user phone numbers", () => {
    expect(() =>
      transformUser({
        id: "user-1",
        email: "teacher@example.com",
        phone_number: "90 123 45 67",
      }),
    ).toThrow(TransformError);
  });

  it("extracts and encrypts complete OAuth integration tokens", () => {
    const result = transformIntegrations({
      user_id: "user-1",
      google_calendar_config: {
        access_token: "access",
        refresh_token: "refresh",
        email: "teacher@example.com",
      },
    });
    const encrypted = result.writes[0]?.data.encryptedTokens;

    expect(Buffer.isBuffer(encrypted)).toBe(true);
    expect(decryptTokens(encrypted as Buffer)).toMatchObject({
      accessToken: "access",
      refreshToken: "refresh",
    });
    expect(result.writes[0]?.data.metadata).toEqual({
      kind: "json",
      value: { email: "teacher@example.com" },
    });
  });

  it("warns and skips incomplete OAuth integration tokens", () => {
    const result = transformIntegrations({
      user_id: "user-1",
      google_calendar_config: { access_token: "access" },
    });
    expect(result.writes).toHaveLength(0);
    expect(result.warnings).toHaveLength(1);
  });

  it("splits legacy lesson plans and derives favorites", () => {
    const result = transformLibraryItem({
      id: "item-1",
      user_id: "user-1",
      type: "lesson_plan",
      title: "Fractions",
      is_favorite: true,
      content: {
        subject: "Math",
        language: "uz",
        objectives: ["Compare fractions"],
        activities: [{ title: "Warm-up" }],
      },
    });
    expect(result.writes.map((write) => write.table)).toEqual([
      "LessonPlan",
      "LibraryFavorite",
    ]);
    expect(result.writes[0]?.data).toMatchObject({
      id: "item-1",
      ownerId: "user-1",
      title: "Fractions",
      subject: "Math",
      language: "UZ",
    });
  });

  it("quarantines unknown library item types", () => {
    const result = transformLibraryItem({
      id: "item-1",
      user_id: "user-1",
      type: "mystery",
    });
    expect(result.quarantineReason).toMatch(/Unknown LibraryItem type/);
  });

  it("hashes legacy phone verification codes", () => {
    const result = transformPhoneVerification({
      id: "phone-1",
      phone_number: "+998901234567",
      code: "123456",
      expires_at: "2026-06-01T12:00:00",
    });
    expect(result.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(result.codeHash).not.toBe("123456");
  });
});

describe("migration DAG", () => {
  it("orders selected parents before children", () => {
    const makeTask = (key: string, dependsOn: string[]) => ({
      key,
      dependsOn,
      sourceTable: key,
      targetTables: [key],
      groups: ["all"],
      transform: () => ({ writes: [] }),
    });
    const ordered = topologicalSort([
      makeTask("assignments", ["grade-categories"]),
      makeTask("grade-categories", []),
    ]);
    expect(ordered.map((task) => task.key)).toEqual([
      "grade-categories",
      "assignments",
    ]);
  });
});
