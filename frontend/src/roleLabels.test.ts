import { describe, expect, it } from "vitest";
import { dashboardTitle } from "./roleLabels";

describe("dashboardTitle", () => {
  it("maps known roles and defaults to patient", () => {
    expect(dashboardTitle("admin")).toBe("Dashboard Admin");
    expect(dashboardTitle("lecturer")).toBe("Dashboard Pendamping");
    expect(dashboardTitle("psychologist")).toBe("Dashboard Psikolog");
    expect(dashboardTitle("external_psychologist")).toBe("Dashboard Psikolog Mitra");
    expect(dashboardTitle("psychiatrist")).toBe("Dashboard Psikiater");
    expect(dashboardTitle("psychiatric_nurse")).toBe("Dashboard Perawat Spesialis Jiwa");
    expect(dashboardTitle("parent")).toBe("Dashboard Orang Tua");
    expect(dashboardTitle(undefined)).toBe("Dashboard Remaja");
  });
});
