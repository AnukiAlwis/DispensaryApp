import { useCallback, useEffect, useState } from "react";
import { ConsultationPrintData } from "../utils/consultationSections";

/**
 * Prints a consultation: `print(data)` mounts the printable markup, opens the browser print
 * dialog once it has rendered, and unmounts it again when printing finishes.
 */
export function usePrintJob() {
  const [printData, setPrintData] = useState<ConsultationPrintData | null>(null);

  useEffect(() => {
    if (!printData) return;
    const clear = () => setPrintData(null);
    window.addEventListener("afterprint", clear);
    // Wait two frames so the portal content is in the DOM before the dialog snapshots the page.
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => window.print());
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      window.removeEventListener("afterprint", clear);
    };
  }, [printData]);

  const print = useCallback((data: ConsultationPrintData) => setPrintData(data), []);

  return { printData, print };
}
