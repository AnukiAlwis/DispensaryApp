import apiClient from "../../../services/apiClient";
import { consultationSectionService, investigationsToWire, outsideToWire, treatmentsToWire } from "./consultationSectionService";

jest.mock("../../../services/apiClient", () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn() },
}));

const api = apiClient as jest.Mocked<typeof apiClient>;

describe("rows still being typed are not sent", () => {
  test("investigations without a test name are dropped, names are trimmed", () => {
    expect(
      investigationsToWire([
        { test: "  FBC ", notes: "" },
        { test: "   ", notes: "orphan notes" },
        { test: "", notes: "" },
      ])
    ).toEqual([{ test: "FBC", notes: null }]);
  });

  test("treatments without a name are dropped", () => {
    expect(treatmentsToWire([{ name: "", notes: "", fee: "500" }])).toEqual([]);
  });

  test("outside drugs without a drug name are dropped", () => {
    expect(outsideToWire([{ drug: " ", dose: "1", frequency: "", days: "", notes: "" }])).toEqual([]);
  });
});

describe("treatment fees", () => {
  test("a typed fee is sent as a number", () => {
    expect(treatmentsToWire([{ name: "Nebulisation", notes: "salbutamol", fee: "600.50" }])).toEqual([
      { name: "Nebulisation", notes: "salbutamol", fee: 600.5 },
    ]);
  });

  test("an empty fee is sent as null (no charge), never as 0", () => {
    expect(treatmentsToWire([{ name: "Dressing", notes: "", fee: "" }])[0].fee).toBeNull();
  });

  test("a fee that is not a number is sent as null", () => {
    expect(treatmentsToWire([{ name: "X", notes: "", fee: "abc" }])[0].fee).toBeNull();
  });
});

describe("outside prescription", () => {
  test("days become a number, blank days become null, blank text becomes null", () => {
    expect(
      outsideToWire([
        { drug: "Cetirizine 10 mg", dose: "1 tab", frequency: "Nocte", days: "5", notes: "" },
        { drug: "Loratadine", dose: "", frequency: "", days: "", notes: "any pharmacy" },
      ])
    ).toEqual([
      { drug: "Cetirizine 10 mg", dose: "1 tab", frequency: "Nocte", days: 5, notes: null },
      { drug: "Loratadine", dose: null, frequency: null, days: null, notes: "any pharmacy" },
    ]);
  });
});

describe("requests", () => {
  beforeEach(() => jest.resetAllMocks());

  test("save replaces the whole list with the draft version, quietly, and returns the new version", async () => {
    api.put.mockResolvedValue({ data: { version: 8, items: [{ name: "Nebulisation", notes: null, fee: 600 }] } });

    const result = await consultationSectionService.save("v1", "treatments", 7, [{ name: "Nebulisation", notes: "", fee: "600" }]);

    expect(api.put).toHaveBeenCalledWith(
      "/visits/v1/treatments",
      { version: 7, items: [{ name: "Nebulisation", notes: null, fee: 600 }] },
      { suppressSnackbar: true }
    );
    expect(result.version).toBe(8);
    expect(result.items).toEqual([{ name: "Nebulisation", notes: "", fee: "600" }]);
  });

  test("outside prescription uses its own path", async () => {
    api.put.mockResolvedValue({ data: { version: 2, items: [] } });
    await consultationSectionService.save("v1", "outsidePrescription", 1, []);
    expect(api.put.mock.calls[0][0]).toBe("/visits/v1/outside-prescription");
  });

  test("get maps the server rows to form rows and keeps the version", async () => {
    api.get.mockResolvedValue({
      data: {
        version: 4,
        items: [
          { drug: "Cetirizine", dose: null, frequency: "Nocte", days: 5, notes: null },
          { drug: "Loratadine", dose: "1", frequency: null, days: null, notes: "x" },
        ],
      },
    });

    const result = await consultationSectionService.get("v1", "outsidePrescription");

    expect(api.get).toHaveBeenCalledWith("/visits/v1/outside-prescription");
    expect(result.version).toBe(4);
    expect(result.items).toEqual([
      { drug: "Cetirizine", dose: "", frequency: "Nocte", days: "5", notes: "" },
      { drug: "Loratadine", dose: "1", frequency: "", days: "", notes: "x" },
    ]);
  });

  test("a zero or missing fee from the server shows as an empty fee box", async () => {
    api.get.mockResolvedValue({
      data: { version: 1, items: [{ name: "A", notes: null, fee: 0 }, { name: "B", notes: null, fee: null }, { name: "C", notes: null, fee: 250.5 }] },
    });

    const result = await consultationSectionService.get<{ fee: string }>("v1", "treatments");

    expect(result.items.map((t) => t.fee)).toEqual(["", "", "250.5"]);
  });
});
