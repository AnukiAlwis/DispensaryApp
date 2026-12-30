import { Patient } from "../../patients/types";
import { DraftLists, PrescriptionItem } from "../types";
import { buildConsultationPrintData } from "./buildPrintData";
import { getPrintSections } from "./consultationSections";

const patient = { firstName: "Anuki", lastName: "Alwis", dob: "2004-01-01", gender: "Female", contact: "0777926565", address: "" } as Patient;

const lists = (over: Partial<DraftLists> = {}): DraftLists => ({
  investigations: [],
  treatments: [],
  outsidePrescription: [],
  ...over,
});

const build = (l: DraftLists, draft = {}, items: PrescriptionItem[] = []) =>
  buildConsultationPrintData({ clinicName: "Clinic", patient, visitTime: "2026-12-05T12:57:00", draft, lists: l, prescriptionItems: items });

describe("buildConsultationPrintData", () => {
  test("a treatment prints its name and notes but never its fee", () => {
    const data = build(lists({ treatments: [{ name: "Nebulisation", notes: "salbutamol", fee: "600.00" }] }));

    expect(data.treatments).toEqual([{ name: "Nebulisation", notes: "salbutamol" }]);
    expect(JSON.stringify(data)).not.toContain("600");
    expect(JSON.stringify(data).toLowerCase()).not.toContain("fee");
  });

  test("outside prescription items map to the printable drug rows with numeric days", () => {
    const data = build(lists({ outsidePrescription: [{ drug: "Cetirizine 10 mg", dose: "1 tab", frequency: "Nocte", days: "5", notes: "any pharmacy" }] }));

    expect(data.outsidePrescription).toEqual([{ drug: "Cetirizine 10 mg", dose: "1 tab", frequency: "Nocte", days: 5, notes: "any pharmacy" }]);
  });

  test("blank days become null", () => {
    const data = build(lists({ outsidePrescription: [{ drug: "X", dose: "", frequency: "", days: "", notes: "" }] }));
    expect(data.outsidePrescription[0].days).toBeNull();
  });

  test("investigations map the test to a printable name", () => {
    const data = build(lists({ investigations: [{ test: "FBC", notes: "fasting" }] }));
    expect(data.investigations).toEqual([{ name: "FBC", notes: "fasting" }]);
  });

  test("only the filled sections end up printable, and outside gets its own page", () => {
    const data = build(
      lists({ outsidePrescription: [{ drug: "Cetirizine", dose: "", frequency: "", days: "", notes: "" }] }),
      { workingDiagnosis: "Allergic rhinitis" }
    );

    const sections = getPrintSections(data);
    expect(sections.map((s) => s.key)).toEqual(["diagnosis", "outside"]);
    expect(sections[1].startsNewPage).toBe(true);
  });

  test("advice alone is enough to print the treatments section", () => {
    const data = build(lists(), { adviceToPatient: "Rest and fluids" });
    expect(getPrintSections(data).map((s) => s.key)).toEqual(["treatments"]);
  });

  test("a legacy clinical-notes draft still prints under the diagnosis", () => {
    const data = build(lists(), { clinicalNotes: "old note" });
    expect(data.diagnosis.clinicalNotes).toBe("old note");
    expect(getPrintSections(data).map((s) => s.key)).toEqual(["diagnosis"]);
  });

  test("patient basics and clinic name are carried over", () => {
    const data = build(lists());
    expect(data.clinicName).toBe("Clinic");
    expect(data.patient.name).toBe("Anuki Alwis");
    expect(data.patient.phone).toBe("0777926565");
    expect(data.visitTime).toBe("2026-12-05 12:57");
  });
});
