import { afterEach, describe, expect, it, vi } from "vitest";
import { api, sessionExpired, storeToken } from "./api";

// XHR palsu secukupnya untuk unggahan rekaman: header, progres, respons, dan galat jaringan.
class FakeXhr {
  static last: FakeXhr;
  status = 0;
  responseText = "";
  headers: Record<string, string> = {};
  upload: { onprogress?: (event: { lengthComputable: boolean; loaded: number; total: number }) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  open = vi.fn();
  send = vi.fn();
  constructor() {
    FakeXhr.last = this;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  respond(status: number, body: unknown) {
    this.status = status;
    this.responseText = JSON.stringify(body);
    this.onload?.();
  }
}

const media = new Blob(["abc"], { type: "video/webm" });

describe("unggah rekaman video", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("mengirim rekaman, melaporkan progres 0..1, lalu mengembalikan data server", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const progress: number[] = [];
    const pending = api.uploadVideoMedia("token", "7", media, (fraction) => progress.push(fraction));
    const xhr = FakeXhr.last;
    expect(xhr.open).toHaveBeenCalledWith("PUT", expect.stringMatching(/\/videos\/sessions\/7\/media$/));
    expect(xhr.headers).toEqual({ "content-type": "video/webm", authorization: "Bearer token" });
    expect(xhr.send).toHaveBeenCalledWith(media);

    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 });
    xhr.upload.onprogress?.({ lengthComputable: false, loaded: 2, total: 0 });
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 4, total: 4 });
    xhr.respond(200, { data: { session: { id: "7", status: "uploaded", byteSize: 3 } } });
    await expect(pending).resolves.toEqual({ session: { id: "7", status: "uploaded", byteSize: 3 } });
    expect(progress).toEqual([0.25, 1]);
  });

  it("menolak dengan pesan server, atau pesan koneksi bila jaringan putus", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const rejected = api.uploadVideoMedia("token", "7", media);
    FakeXhr.last.respond(409, { error: { code: "TEST_SESSION_EXPIRED", message: "The test must be completed in one session" } });
    await expect(rejected).rejects.toThrow("The test must be completed in one session");

    const offline = api.uploadVideoMedia("token", "7", media);
    FakeXhr.last.onerror?.();
    await expect(offline).rejects.toThrow("Periksa koneksi internet");
  });
});

it("mengakhiri sesi sekali saat API rekaman menolak token", async () => {
  const storage = new Map<string, string>();
  const assign = vi.fn(() => expect(sessionExpired).toBe(true));
  vi.stubGlobal("sessionStorage", {
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key)
  });
  vi.stubGlobal("window", { location: { assign } });
  vi.stubGlobal("XMLHttpRequest", FakeXhr);
  const fetch = vi.fn().mockResolvedValue({ status: 401 });
  vi.stubGlobal("fetch", fetch);
  storeToken("token");

  try {
    await expect(api.grantVideoConsent("token")).rejects.toThrow("Sesi berakhir. Silakan masuk lagi.");
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/videos\/consent$/), expect.objectContaining({
      headers: expect.objectContaining({ authorization: "Bearer token" })
    }));
    const upload = api.uploadVideoMedia("token", "7", media);
    FakeXhr.last.respond(401, { error: { code: "UNAUTHENTICATED", message: "Authentication is required" } });
    await expect(upload).rejects.toThrow("Sesi berakhir. Silakan masuk lagi.");
    expect(storage.size).toBe(0);
    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith("/login?expired=1");
  } finally {
    storeToken("test-reset");
    vi.unstubAllGlobals();
  }
});

// Mock HTTP mengikuti envelope data API frontend.
describe("parent WhatsApp OTP API", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("posts only phone for requests and phone/code for verification, returning existing AuthResponse", async () => {
    const queued = { message: "Queued", retryAfterSeconds: 60, expiresInSeconds: 300 };
    const session = { token: "parent-token", user: { id: "1", role: "parent", mustChangePassword: false } };
    const fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ data: queued }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ data: session }) });
    vi.stubGlobal("fetch", fetch);
    await expect(api.requestParentOtp("6281234567890")).resolves.toEqual(queued);
    await expect(api.verifyParentOtp("6281234567890", "012345")).resolves.toEqual(session);
    expect(fetch).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/auth\/parent\/request-otp$/), {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: "6281234567890" })
    });
    expect(fetch).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/auth\/parent\/verify-otp$/), {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: "6281234567890", code: "012345" })
    });
  });

  it("rejects an invalid OTP without expiring an existing session", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false, status: 401, json: async () => ({ error: { code: "INVALID_OTP", message: "Invalid code" } })
    }));
    await expect(api.verifyParentOtp("6281234567890", "012345")).rejects.toThrow("Invalid code");
  });
});

// Pemanggilan API langsung juga menormalisasi nomor saat formulir dikirim tanpa blur.
describe("phone payload normalization without blur", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["0812-3456-7890", "6281234567890"],
    ["+62 812-3456-7890", "6281234567890"],
    ["6281234567890", "6281234567890"],
    ["0812junk34567890", "0812junk34567890"],
    ["+1 812-345-6789", "+1 812-345-6789"],
    ["+081234567890", "+081234567890"],
    ["08", "08"],
    ["", ""],
    ["  ", "  "]
  ])("normalizes only valid Indonesian numbers: %s", async (input, expected) => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: {} }) });
    vi.stubGlobal("fetch", fetch);
    const registration = Object.freeze({ email: "demo@example.test", fullName: "Demo", password: "test-password", parentWhatsapp: input });
    const profile = Object.freeze({ fullName: "Demo", phone: input, parentWhatsapp: input, whatsapp: input });
    const staff = Object.freeze({ fullName: "Demo", email: "staff@example.test", password: "test-password", role: "psychiatric_nurse" as const, whatsapp: input });
    const cases = [
      { send: () => api.requestParentOtp(input), body: { phone: expected } },
      { send: () => api.verifyParentOtp(input, "012345"), body: { phone: expected, code: "012345" } },
      { send: () => api.register(registration), body: { ...registration, parentWhatsapp: expected } },
      { send: () => api.updateProfile("token", profile), body: { ...profile, phone: expected, parentWhatsapp: expected, whatsapp: expected } },
      { send: () => api.createStaffUser("token", staff), body: { ...staff, whatsapp: expected } },
      { send: () => api.updateStaffWhatsapp("token", "1", input), body: { whatsapp: expected } }
    ];
    for (const testCase of cases) {
      await testCase.send();
      expect(JSON.parse(fetch.mock.lastCall![1].body)).toEqual(testCase.body);
    }
    expect(registration.parentWhatsapp).toBe(input);
    expect(profile.phone).toBe(input);
    expect(staff.whatsapp).toBe(input);
  });

  it("keeps clearing with null and omits absent optional fields", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: {} }) });
    vi.stubGlobal("fetch", fetch);
    await api.updateProfile("token", { phone: null, parentWhatsapp: null, whatsapp: null });
    expect(JSON.parse(fetch.mock.lastCall![1].body)).toEqual({ phone: null, parentWhatsapp: null, whatsapp: null });
    await api.updateProfile("token", { fullName: "Name only" });
    expect(JSON.parse(fetch.mock.lastCall![1].body)).toEqual({ fullName: "Name only" });
    await api.updateStaffWhatsapp("token", "1", null);
    expect(JSON.parse(fetch.mock.lastCall![1].body)).toEqual({ whatsapp: null });
    await api.createStaffUser("token", { fullName: "Demo", email: "staff@example.test", password: "test-password", role: "psychiatric_nurse" });
    expect(JSON.parse(fetch.mock.lastCall![1].body)).not.toHaveProperty("whatsapp");
  });
});

describe("penanganan respons non-JSON dan rate limit", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("menampilkan pesan ramah saat server mengembalikan 429 non-JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => {
        throw new SyntaxError("Unexpected token 'T', \"Too many r\"... is not valid JSON");
      }
    }));
    await expect(api.login("user@example.test", "secret")).rejects.toThrow(
      "Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi."
    );
  });

  it("meneruskan pesan JSON saat server mengembalikan 429 JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: { code: "RATE_LIMITED", message: "Tunggu sebentar" } })
    }));
    await expect(api.login("user@example.test", "secret")).rejects.toThrow("Tunggu sebentar");
  });

  it("menampilkan pesan umum saat server atau proxy mengembalikan 502 non-JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError("Unexpected token '<'");
      }
    }));
    await expect(api.login("user@example.test", "secret")).rejects.toThrow(
      "Permintaan gagal diproses. Silakan coba lagi."
    );
  });
});
