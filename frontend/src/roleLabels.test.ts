import { describe, expect, it } from "vitest";
import { dashboardTitle } from "./roleLabels";

describe("dashboardTitle", () => {
  it("maps known roles and defaults to adolescent", () => {
    expect(dashboardTitle("parent")).toBe("Dashboard Orang Tua");
    expect(dashboardTitle("admin")).toBe("Dashboard Admin");
    expect(dashboardTitle("psychologist")).toBe("Dashboard Psikolog");
    expect(dashboardTitle("psychiatrist")).toBe("Dashboard Psikiater");
    expect(dashboardTitle("psychiatric_nurse")).toBe("Dashboard Perawat Spesialis Jiwa");
    expect(dashboardTitle("adolescent")).toBe("Dashboard Remaja");
    expect(dashboardTitle("adolescent_cancer")).toBe("Dashboard Remaja dengan Kanker");
    expect(dashboardTitle(undefined)).toBe("Dashboard Remaja");
  });
});
