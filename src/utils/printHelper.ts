import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

export type PrintFormat = 'a4' | '80mm';

export interface PrintJob {
  id: string;
  title: string;
  format: PrintFormat;
  node: HTMLElement;
}

type PrintFallbackListener = (job: PrintJob) => void;
const listeners = new Set<PrintFallbackListener>();

export function subscribePrintFallback(listener: PrintFallbackListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function syncFormValuesIntoClone(sourceRoot: HTMLElement, cloneRoot: HTMLElement): void {
  const srcInputs = sourceRoot.querySelectorAll('input, textarea, select');
  const dstInputs = cloneRoot.querySelectorAll('input, textarea, select');
  srcInputs.forEach((src, idx) => {
    const dst = dstInputs[idx];
    if (!dst) return;
    if (src instanceof HTMLInputElement && dst instanceof HTMLInputElement) {
      if (src.type === 'checkbox' || src.type === 'radio') {
        if (src.checked) dst.setAttribute('checked', 'checked');
        else dst.removeAttribute('checked');
      } else {
        dst.setAttribute('value', src.value);
      }
    } else if (src instanceof HTMLTextAreaElement && dst instanceof HTMLTextAreaElement) {
      dst.textContent = src.value;
    } else if (src instanceof HTMLSelectElement && dst instanceof HTMLSelectElement) {
      const selected = src.value;
      Array.from(dst.options).forEach((opt) => {
        if (opt.value === selected) opt.setAttribute('selected', 'selected');
        else opt.removeAttribute('selected');
      });
    }
  });
}

export function capturePrintableNode(): { node: HTMLElement; format: PrintFormat } | null {
  if (typeof document === 'undefined') return null;

  const receipt = document.querySelector<HTMLElement>('[data-print-root="receipt"]');
  const modal = document.querySelector<HTMLElement>('[data-print-root="modal"]');
  const page = document.querySelector<HTMLElement>('[data-print-root="page"]');

  const target = receipt ?? modal ?? page;
  if (!target) return null;

  const format: PrintFormat =
    target.getAttribute('data-print-format') === '80mm' ? '80mm' : 'a4';

  const clone = target.cloneNode(true) as HTMLElement;
  syncFormValuesIntoClone(target, clone);

  clone.querySelectorAll('.no-print, .print\\:hidden').forEach((el) => el.remove());

  // Make hidden print-only blocks visible inside cloned preview/export
  clone.querySelectorAll('.hidden.print\\:block, .print\\:block').forEach((el) => {
    el.classList.remove('hidden');
  });

  // Normalize Recharts fixed-pixel wrappers and SVGs using live measured dimensions so charts scale proportionally inside print sheets and PDFs
  const srcContainers = target.querySelectorAll<HTMLElement>('.recharts-responsive-container');
  const dstContainers = clone.querySelectorAll<HTMLElement>('.recharts-responsive-container');
  srcContainers.forEach((srcContainer, idx) => {
    const dstContainer = dstContainers[idx];
    if (!dstContainer) return;
    const cRect = srcContainer.getBoundingClientRect();
    dstContainer.style.position = 'relative';
    dstContainer.style.display = 'block';
    dstContainer.style.width = '100%';
    dstContainer.style.minWidth = '0';
    if (cRect.width > 0 && cRect.height > 0) {
      const scaledHeight = Math.max(
        180,
        Math.round(cRect.height * Math.min(1, 680 / cRect.width))
      );
      dstContainer.style.height = `${scaledHeight}px`;
    }
    const parent = dstContainer.parentElement;
    if (parent && parent.className.includes('h-')) {
      parent.style.height = 'auto';
    }
    dstContainer.querySelectorAll<HTMLElement>(':scope > div').forEach((child) => {
      child.style.width = '100%';
      child.style.height = '100%';
    });
  });

  clone.querySelectorAll<HTMLElement>('.recharts-wrapper').forEach((el) => {
    el.style.position = 'relative';
    el.style.display = 'block';
    el.style.width = '100%';
    el.style.maxWidth = '100%';
    el.style.height = '100%';
  });

  const srcSvgs = target.querySelectorAll<SVGSVGElement>('svg.recharts-surface');
  const dstSvgs = clone.querySelectorAll<SVGSVGElement>('svg.recharts-surface');
  srcSvgs.forEach((srcSvg, idx) => {
    const dstSvg = dstSvgs[idx];
    if (!dstSvg) return;
    const rect = srcSvg.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      if (!dstSvg.getAttribute('viewBox')) {
        dstSvg.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
      }
      dstSvg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      dstSvg.setAttribute('width', '100%');
      dstSvg.setAttribute('height', '100%');
      dstSvg.style.width = '100%';
      dstSvg.style.maxWidth = '100%';
      dstSvg.style.height = '100%';
      dstSvg.style.display = 'block';
    }
  });

  return { node: clone, format };
}

export function sanitizeFileName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'tahasca-document'
  );
}

export function triggerPrint(
  docTitle?: string,
  options?: { openPreviewOnly?: boolean }
): void {
  if (typeof window === 'undefined') return;

  const resolvedTitle = docTitle || document.title || 'TAHASCO STAR COMPANY';
  const captured = capturePrintableNode();

  if (options?.openPreviewOnly && captured) {
    const job: PrintJob = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: resolvedTitle,
      format: captured.format,
      node: captured.node,
    };
    listeners.forEach((fn) => fn(job));
    return;
  }

  const previousTitle = document.title;
  if (docTitle) {
    document.title = docTitle;
  }

  let restored = false;
  const restoreTitle = () => {
    if (restored) return;
    restored = true;
    document.title = previousTitle;
    window.removeEventListener('afterprint', restoreTitle);
  };

  if (docTitle) {
    window.addEventListener('afterprint', restoreTitle, { once: true });
    window.setTimeout(restoreTitle, 1500);
  }

  let printStarted = false;
  const onBeforePrint = () => {
    printStarted = true;
  };
  window.addEventListener('beforeprint', onBeforePrint, { once: true });

  const start = performance.now();
  try {
    window.print();
  } catch {
    // Blocked by browser/sandbox policy
  }
  const elapsed = performance.now() - start;

  window.setTimeout(() => {
    window.removeEventListener('beforeprint', onBeforePrint);
    if (!printStarted && elapsed < 150 && captured && listeners.size > 0) {
      const job: PrintJob = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: resolvedTitle,
        format: captured.format,
        node: captured.node,
      };
      listeners.forEach((fn) => fn(job));
    }
  }, 150);
}

export async function exportNodeToPdf(
  element: HTMLElement,
  title: string,
  format: PrintFormat
): Promise<void> {
  const dataUrl = await toPng(element, {
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    cacheBust: true,
    fontEmbedCSS: '',
  });

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not render document image for PDF.'));
    img.src = dataUrl;
  });

  const fileName = `${sanitizeFileName(title)}.pdf`;

  if (format === '80mm') {
    const contentWidthMm = 74;
    const contentHeightMm = (img.height * contentWidthMm) / img.width;
    const pageHeightMm = Math.max(110, Math.ceil(contentHeightMm) + 10);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [80, pageHeightMm],
    });
    pdf.addImage(dataUrl, 'PNG', 3, 5, contentWidthMm, contentHeightMm);
    pdf.save(fileName);
    return;
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const marginMm = 10;
  const usableWidthMm = pageWidthMm - marginMm * 2;
  const usableHeightMm = pageHeightMm - marginMm * 2;
  const scaledHeightMm = (img.height * usableWidthMm) / img.width;

  let remainingHeight = scaledHeightMm;
  let offsetMm = 0;

  pdf.addImage(dataUrl, 'PNG', marginMm, marginMm, usableWidthMm, scaledHeightMm);
  remainingHeight -= usableHeightMm;

  while (remainingHeight > 1) {
    offsetMm -= usableHeightMm;
    pdf.addPage();
    pdf.addImage(dataUrl, 'PNG', marginMm, marginMm + offsetMm, usableWidthMm, scaledHeightMm);
    remainingHeight -= usableHeightMm;
  }

  pdf.save(fileName);
}

function collectDocumentStyles(): string {
  const chunks: string[] = [];
  Array.from(document.styleSheets).forEach((sheet) => {
    try {
      const rules = Array.from(sheet.cssRules || []);
      chunks.push(rules.map((r) => r.cssText).join('\n'));
    } catch {
      // Skip cross-origin font stylesheets
    }
  });
  return chunks.join('\n');
}

export function downloadPrintableHtml(
  node: HTMLElement,
  title: string,
  format: PrintFormat
): void {
  const styles = collectDocumentStyles();
  const wrapperClass =
    format === '80mm' ? 'print-preview-sheet print-thermal-80mm' : 'print-preview-sheet print-a4';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${title.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>
  <style>${styles}</style>
  <style>
    body { background: #ffffff; margin: 0; padding: 16px; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="${wrapperClass}">
    ${node.outerHTML}
  </div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileName(title)}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
