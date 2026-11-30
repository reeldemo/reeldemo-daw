export type ImportReportCategory = 'mapped' | 'dropped' | 'warning';

export interface ImportReportEntry {
  category: ImportReportCategory;
  field: string;
  detail: string;
}

export interface ImportReport {
  sourceFormat: string;
  fileName: string;
  mapped: string[];
  dropped: ImportReportEntry[];
  warnings: ImportReportEntry[];
}

export function createImportReport(fileName: string, sourceFormat: string): ImportReport {
  return {
    sourceFormat,
    fileName,
    mapped: [],
    dropped: [],
    warnings: [],
  };
}

export function reportMapped(report: ImportReport, summary: string): void {
  report.mapped.push(summary);
}

export function reportDropped(report: ImportReport, field: string, detail: string): void {
  report.dropped.push({ category: 'dropped', field, detail });
}

export function reportWarning(report: ImportReport, field: string, detail: string): void {
  report.warnings.push({ category: 'warning', field, detail });
}

export function mergeImportReports(base: ImportReport, extra: ImportReport): ImportReport {
  return {
    sourceFormat: base.sourceFormat || extra.sourceFormat,
    fileName: base.fileName || extra.fileName,
    mapped: [...base.mapped, ...extra.mapped],
    dropped: [...base.dropped, ...extra.dropped],
    warnings: [...base.warnings, ...extra.warnings],
  };
}

export function formatImportReportSummary(report: ImportReport): string {
  const parts: string[] = [];
  if (report.mapped.length) parts.push(`${report.mapped.length} mapped`);
  if (report.dropped.length) parts.push(`${report.dropped.length} dropped`);
  if (report.warnings.length) parts.push(`${report.warnings.length} warning(s)`);
  return parts.join(', ') || 'no changes reported';
}