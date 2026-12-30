import { ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ConsultationPrintData,
  PrintDrug,
  PrintNamedItem,
  getPrintSections,
  hasText,
} from "../../utils/consultationSections";
import { formatFrequency } from "../../utils/frequencyTerms";
import "./print.css";

const DASH = "—";

const DrugTable = ({ items }: { items: PrintDrug[] }) => (
  <table>
    <thead>
      <tr>
        <th>Drug</th>
        <th>Dose</th>
        <th>Frequency</th>
        <th>Days</th>
        {items.some((i) => hasText(i.notes)) && <th>Notes</th>}
      </tr>
    </thead>
    <tbody>
      {items
        .filter((i) => hasText(i.drug))
        .map((i, idx) => (
          <tr key={idx}>
            <td>{i.drug}</td>
            <td>{i.dose || DASH}</td>
            <td>{i.frequency ? formatFrequency(i.frequency) : DASH}</td>
            <td>{i.days ?? DASH}</td>
            {items.some((x) => hasText(x.notes)) && <td>{i.notes || ""}</td>}
          </tr>
        ))}
    </tbody>
  </table>
);

const NamedTable = ({ items, heading }: { items: PrintNamedItem[]; heading: string }) => (
  <table>
    <thead>
      <tr>
        <th>{heading}</th>
        <th>Notes</th>
      </tr>
    </thead>
    <tbody>
      {items
        .filter((i) => hasText(i.name))
        .map((i, idx) => (
          <tr key={idx}>
            <td>{i.name}</td>
            <td>{i.notes || ""}</td>
          </tr>
        ))}
    </tbody>
  </table>
);

const Block = ({ label, value }: { label: string; value?: string | null }) =>
  hasText(value) ? (
    <p className="print-block">
      <span className="print-label">{label}: </span>
      {value!.trim()}
    </p>
  ) : null;

/**
 * Printable consultation summary: clinic, patient basics, then ONLY the sections that have data.
 * Rendered in a portal on <body> and hidden on screen; print.css shows it (and hides the app) when
 * printing. It takes no monetary data, so billing amounts and treatment fees can never print.
 */
export default function PrintableConsultation({ data }: { data: ConsultationPrintData }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const sections = getPrintSections(data);

  const body: Record<string, ReactNode> = {
    diagnosis: (
      <>
        <Block label="Clinical notes" value={data.diagnosis.clinicalNotes} />
        <Block label="Presenting complaint" value={data.diagnosis.presentingComplaint} />
        <Block label="Examination findings" value={data.diagnosis.examinationFindings} />
        <Block label="Working diagnosis" value={data.diagnosis.workingDiagnosis} />
      </>
    ),
    investigations: <NamedTable items={data.investigations} heading="Test" />,
    treatments: (
      <>
        {data.treatments.some((t) => hasText(t.name)) && (
          <NamedTable items={data.treatments} heading="Treatment" />
        )}
        <Block label="Advice to patient" value={data.adviceToPatient} />
      </>
    ),
    prescription: <DrugTable items={data.prescription} />,
    outside: <DrugTable items={data.outsidePrescription} />,
  };

  return createPortal(
    <div className="print-only" data-testid="printable-consultation">
      {hasText(data.clinicName) && <h1>{data.clinicName}</h1>}
      <p className="print-subtitle">Consultation Summary</p>

      <div className="print-patient">
        <div>
          <span className="print-label">Patient: </span>
          {data.patient.name || DASH}
        </div>
        <div>
          <span className="print-label">Visit time: </span>
          {data.visitTime || DASH}
        </div>
        <div>
          <span className="print-label">Age: </span>
          {data.patient.age || DASH}
        </div>
        <div>
          <span className="print-label">Phone: </span>
          {data.patient.phone || DASH}
        </div>
      </div>

      {sections.map((section) => (
        <section key={section.key} className={section.startsNewPage ? "print-page-break" : undefined}>
          <h2>{section.title}</h2>
          <div className="print-section-body">{body[section.key]}</div>
        </section>
      ))}
    </div>,
    document.body
  );
}
