import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avatarUrl, readAvatar, removeAvatar, setAvatar, sniffImageType } from "@/lib/avatars";
import { asUser, createDb, type Db } from "@/lib/db";
import { createHousehold, findOrCreateUser, getMembers } from "@/lib/households";
import { ensureDemoHousehold } from "@/lib/dev/demo";
import type { FileStorage } from "@/lib/services/storage";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const WEBP = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");

describe("avatars", () => {
  const uploads = mkdtempSync(path.join(tmpdir(), "avatars-"));
  let db: Db;
  let alex: string, sam: string, eve: string, householdId: string;

  beforeAll(async () => {
    process.env.UPLOADS_DIR = uploads;
    db = await createDb({ dataDir: "memory", url: "" });
    const files = new Map<string, Uint8Array>();
    const storage: FileStorage = { kind: "memory", put: async (k, b) => void files.set(k, b), get: async (k) => files.get(k)!, remove: async (k) => void files.delete(k) };
    const demo = await ensureDemoHousehold(db, { storage });
    ({ householdId } = demo);
    alex = demo.alex.id;
    sam = demo.sam.id;
    eve = (await findOrCreateUser(db, "eve@example.com", "Eve")).id;
    await createHousehold(db, eve, "Eve");
  });
  afterAll(() => rmSync(uploads, { recursive: true, force: true }));

  it("recognizes images by their bytes, not their name", () => {
    expect(sniffImageType(JPEG)).toBe("image/jpeg");
    expect(sniffImageType(PNG)).toBe("image/png");
    expect(sniffImageType(WEBP)).toBe("image/webp");
    expect(sniffImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });

  it("rejects files that aren't small images", async () => {
    await expect(setAvatar(asUser(db, alex), alex, new TextEncoder().encode("%PDF-1.4"))).rejects.toThrow("avatar_invalid");
    await expect(setAvatar(asUser(db, alex), alex, new Uint8Array(600 * 1024).fill(0xff))).rejects.toThrow("avatar_too_large");
  });

  it("shows a photo to housemates only, and replaces it on change", async () => {
    await setAvatar(asUser(db, alex), alex, JPEG);
    const [first] = (await getMembers(asUser(db, sam), householdId)).filter((m) => m.id === alex);
    expect(avatarUrl(first!)).toMatch(new RegExp(`^/api/avatars/${alex}\\?v=\\d+$`));

    expect(await readAvatar(asUser(db, sam), alex)).toEqual({ bytes: JPEG, type: "image/jpeg" });
    expect(await readAvatar(asUser(db, eve), alex)).toBeNull();

    await setAvatar(asUser(db, alex), alex, PNG);
    expect((await readAvatar(asUser(db, alex), alex))?.type).toBe("image/png");

    await removeAvatar(asUser(db, alex), alex);
    expect(await readAvatar(asUser(db, sam), alex)).toBeNull();
    const [removed] = (await getMembers(db, householdId)).filter((m) => m.id === alex);
    expect(avatarUrl(removed!)).toBeNull();
  });

  it("can't change someone else's photo", async () => {
    await setAvatar(asUser(db, eve), alex, JPEG).catch(() => {});
    expect(await readAvatar(db, alex)).toBeNull();
  });
});
