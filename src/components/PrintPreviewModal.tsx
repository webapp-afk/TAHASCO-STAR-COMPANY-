import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileCode2,
  Printer,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  downloadPrintableHtml,
  exportNodeToPdf,
  type PrintJob,
} from '../utils/printHelper';

interface PrintPreviewModalProps {
  job: PrintJob | null;
  onClose: () => void;
}

export function PrintPreviewModal({ job, onClose }: PrintPreviewModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    if (!job || !containerRef.current) return;
    const previewClone = job.node.cloneNode(true) as HTMLElement;
    containerRef.current.replaceChildren(previewClone);
  }, [job]);

  if (!job) return null;

  const handleDownloadPdf = async () => {
    if (!containerRef.current) return;
    setError('');
    setDownloadingPdf(true);
    try {
      await exportNodeToPdf(containerRef.current, job.title, job.format);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate PDF. Use Download Printable File instead.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadHtml = () => {
    downloadPrintableHtml(job.node, job.title, job.format);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Print Preview: ${job.title}`}
      className="no-print fixed inset-0 z-[60] bg-slate-900/60 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Toolbar */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-display font-bold text-slate-900 truncate">
              Print &amp; PDF Preview — {job.title}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Download as PDF, save a self-printing file, or open in a full browser tab to print directly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="h-9 px-3.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingPdf ? 'Generating PDF...' : 'Download PDF'}
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              Printable File (.html)
            </button>

            <a
              href={typeof window !== 'undefined' ? window.location.href : '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Tab to Print
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Retry Print
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="h-9 w-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-5 mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Sheet Preview Viewport */}
        <div className="flex-1 overflow-y-auto p-5 bg-slate-100">
          <div
            ref={containerRef}
            className={`print-preview-sheet mx-auto bg-white border border-slate-200 shadow-sm ${
              job.format === '80mm' ? 'max-w-[340px] p-4' : 'max-w-[820px] p-6'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
