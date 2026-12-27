import { deflateSync } from "node:zlib";
import { type APIRequestContext, type Page, expect } from "@playwright/test";

const PASSWORD = "correct-horse";

export type SeededHours = {
  coachEmail: string;
  clubEmail: string;
  password: string;
};

async function json(response: { ok: () => boolean; status: () => number; text: () => Promise<string> }) {
  const text = await response.text();
  if (!response.ok()) {
    throw new Error(`API ${response.status()}: ${text}`);
  }
  return JSON.parse(text) as Record<string, unknown>;
}

export async function seedHoursFixture(request: APIRequestContext, apiBase: string): Promise<SeededHours> {
  const stamp = Date.now();
  const coachEmail = `coach-${stamp}@triviumsports.test`;
  const clubEmail = `club-${stamp}@triviumsports.test`;

  const coach = await json(
    await request.post(`${apiBase}/api/v1/auth/register`, {
      data: { email: coachEmail, password: PASSWORD, role: "COACH" },
    }),
  );
  const club = await json(
    await request.post(`${apiBase}/api/v1/auth/register`, {
      data: { email: clubEmail, password: PASSWORD, role: "CLUB_DIRECTOR" },
    }),
  );

  const org = await json(
    await request.post(`${apiBase}/api/v1/organizations`, {
      headers: { Authorization: `Bearer ${String(club.accessToken)}` },
      data: { name: `E2E Tennis Club ${stamp}`, city: "Austin", state: "TX", sports: ["tennis"] },
    }),
  );

  await json(
    await request.post(`${apiBase}/api/v1/organizations/${String(org.id)}/members`, {
      headers: { Authorization: `Bearer ${String(club.accessToken)}` },
      data: { userId: String(coach.publicId), memberRole: "CLUB_STAFF" },
    }),
  );

  return { coachEmail, clubEmail, password: PASSWORD };
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("login-form")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Your account" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
}

function crc32(bytes: Buffer): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return ~crc >>> 0;
}

/** A plain picture, different on each run because the library reports copies. No file is stored with the tests. */
export function testPicture(width: number, height: number, shade: number, stamp: string): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 0, 0, 0, 0], 8);
  const rows = Buffer.alloc((width + 1) * height, shade);
  for (let y = 0; y < height; y++) {
    rows[y * (width + 1)] = 0;
  }
  rows.write(stamp, 1, "latin1");
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
