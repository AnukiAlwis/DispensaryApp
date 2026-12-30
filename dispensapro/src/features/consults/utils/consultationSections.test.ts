import {
  ConsultationPrintData,
  getPrintSections,
  hasDiagnosisContent,
  hasDrugsContent,
  hasInvestigationsContent,
  hasText,
  hasTreatmentsContent,
} from "./consultationSections";

const empty = (): ConsultationPrintData => ({
  clinicName: "Himalaya Medical Associates",
  patient: { name: "Anuki Alwis", age: "22 yrs", phone: "0777926565" },
  visitTime: "2026-12-05 12:34",
  diagnosis: {},
  investigations: [],
  treatments: [],
  adviceToPatient: "",
  prescription: [],
  outsidePrescription: [],
});

const keys = (d: ConsultationPrintData) => getPrintSections(d).map((s) => s.key);

describe("hasText", () => {
  test("treats whitespace-only, empty and missing text as empty", () => {
    expect(hasText("   \n\t ")).toBe(false);
    expect(hasText("")).toBe(false);
    expect(hasText(null)).toBe(false);
    expect(hasText(undefined)).toBe(false);
    expect(hasText(" cough ")).toBe(true);
  });
});

describe("hasContent helpers", () => {
  test("diagnosis is filled when any of its texts has content", () => {
    expect(hasDiagnosisContent({})).toBe(false);
    expect(hasDiagnosisContent({ clinicalNotes: "  " })).toBe(false);
    expect(hasDiagnosisContent({ workingDiagnosis: "Acute gastritis" })).toBe(true);
    expect(hasDiagnosisContent({ clinicalNotes: "sore throat" })).toBe(true);
  });

  test("lists ignore blank rows", () => {
    expect(hasInvestigationsContent([])).toBe(false);
    expect(hasInvestigationsContent([{ name: "  " }])).toBe(false);
    expect(hasInvestigationsContent([{ name: "FBC" }])).toBe(true);
    expect(hasDrugsContent([{ drug: "" }])).toBe(false);
    expect(hasDrugsContent([{ drug: "Paracetamol 500 mg" }])).toBe(true);
  });

  test("treatments count when there is a treatment OR advice", () => {
    expect(hasTreatmentsContent([], "")).toBe(false);
    expect(hasTreatmentsContent([], "Rest")).toBe(true);
    expect(hasTreatmentsContent([{ name: "Nebulisation" }], "")).toBe(true);
  });
});

describe("getPrintSections", () => {
  test("only the patient basics print when no section has data", () => {
    expect(keys(empty())).toEqual([]);
  });

  test("a diagnosis and a prescription but nothing else print only those two, in order", () => {
    const d = empty();
    d.diagnosis = { workingDiagnosis: "Acute pharyngitis" };
    d.prescription = [{ drug: "Amoxicillin 500 mg", dose: "1 cap", frequency: "TDS", days: 5 }];
    expect(keys(d)).toEqual(["diagnosis", "prescription"]);
  });

  test("whitespace-only text is treated as empty and not printed", () => {
    const d = empty();
    d.diagnosis = { clinicalNotes: "    ", presentingComplaint: "\n" };
    d.adviceToPatient = "   ";
    expect(keys(d)).toEqual([]);
  });

  test("all sections print in the fixed order", () => {
    const d = empty();
    d.diagnosis = { workingDiagnosis: "x" };
    d.investigations = [{ name: "FBC" }];
    d.treatments = [{ name: "Dressing" }];
    d.prescription = [{ drug: "A" }];
    d.outsidePrescription = [{ drug: "B" }];
    expect(keys(d)).toEqual(["diagnosis", "investigations", "treatments", "prescription", "outside"]);
  });

  test("only the outside prescription starts on a new page", () => {
    const d = empty();
    d.prescription = [{ drug: "A" }];
    d.outsidePrescription = [{ drug: "B" }];
    const sections = getPrintSections(d);
    expect(sections.find((s) => s.key === "prescription")!.startsNewPage).toBe(false);
    expect(sections.find((s) => s.key === "outside")!.startsNewPage).toBe(true);
  });

  test("the print model has no monetary fields, so fees and bill amounts cannot be printed", () => {
    const d = empty();
    d.treatments = [{ name: "Nebulisation", notes: "salbutamol" }];
    const serialised = JSON.stringify(d).toLowerCase();
    ["fee", "price", "amount", "total", "discount", "cost"].forEach((word) =>
      expect(serialised).not.toContain(word)
    );
  });
});
