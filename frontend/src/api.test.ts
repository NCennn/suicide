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
