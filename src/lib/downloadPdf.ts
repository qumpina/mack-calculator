import type { jsPDF } from "jspdf";
import type { Solution } from "./mack";
import { createSolutionPdf } from "./pdf";

declare global {
  interface Window {
    jspdf?: { jsPDF: typeof jsPDF };
  }
}

let library: Promise<typeof jsPDF> | undefined;
function loadLibrary(): Promise<typeof jsPDF> {
  if (window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
  if (!library)
    library = new Promise<typeof jsPDF>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `${import.meta.env.BASE_URL}vendor/jspdf.umd.min.js`;
      script.onload = () => {
        if (window.jspdf) resolve(window.jspdf.jsPDF);
        else {
          script.remove();
          reject(new Error("PDF library did not load"));
        }
      };
      script.onerror = () => {
        script.remove();
        reject(new Error("PDF library unavailable"));
      };
      document.head.append(script);
    }).catch((error) => {
      library = undefined;
      throw error;
    });
  return library;
}

let font: Promise<string> | undefined;
function loadFont() {
  if (!font)
    font = fetch(`${import.meta.env.BASE_URL}fonts/DejaVuSans.ttf`)
      .then(async (response) => {
        if (!response.ok) throw new Error("PDF font unavailable");
        const bytes = new Uint8Array(await response.arrayBuffer());
        let binary = "";
        for (let offset = 0; offset < bytes.length; offset += 8192) {
          binary += String.fromCharCode(
            ...bytes.subarray(offset, offset + 8192),
          );
        }
        return btoa(binary);
      })
      .catch((error) => {
        font = undefined;
        throw error;
      });
  return font;
}

export async function downloadSolutionPdf(solution: Solution): Promise<void> {
  const [Pdf, fontData] = await Promise.all([loadLibrary(), loadFont()]);
  const pdf = createSolutionPdf(solution, Pdf, fontData);
  const url = URL.createObjectURL(pdf.output("blob"));
  const link = document.createElement("a");
  link.href = url;
  link.download = "reshenie-metodom-maka.pdf";
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
