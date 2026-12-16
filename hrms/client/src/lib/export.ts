import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export type Row = Record<string, string | number | null | undefined>;

/** Small utility class that turns tabular data into downloadable CSV and PDF files. */
export class Exporter {
  static toCsv(rows: Row[], columns?: string[]): string {
    const headers = columns ?? (rows[0] ? Object.keys(rows[0]) : []);
    const escape = (value: unknown) => {
      const text = value === null || value === undefined ? '' : String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    return [headers.join(','), ...rows.map((row) => headers.map((h) => escape(row[h])).join(','))].join('\n');
  }

  static downloadCsv(filename: string, rows: Row[], columns?: string[]): void {
    const blob = new Blob([`﻿${Exporter.toCsv(rows, columns)}`], { type: 'text/csv;charset=utf-8;' });
    Exporter.download(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
  }

  static downloadPdf(
    filename: string,
    title: string,
    sections: Array<{ heading: string; rows: Row[]; columns?: string[] }>,
    subtitle?: string,
  ): void {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    doc.setFillColor(15, 30, 74);
    doc.rect(0, 0, doc.internal.pageSize.getWidth(), 64, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text(title, 40, 40);
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(10);
    doc.text(subtitle ?? `Generated ${new Date().toLocaleString('en-US')}`, 40, 84);

    let y = 104;
    sections.forEach((section) => {
      const columns = section.columns ?? (section.rows[0] ? Object.keys(section.rows[0]) : []);
      doc.setTextColor(15, 30, 74);
      doc.setFontSize(12);
      doc.text(section.heading, 40, y);
      autoTable(doc, {
        startY: y + 8,
        head: [columns],
        body: section.rows.map((r) => columns.map((c) => String(r[c] ?? ''))),
        styles: { fontSize: 8, cellPadding: 4 },
        headStyles: { fillColor: [37, 99, 235] },
        margin: { left: 40, right: 40 },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 28;
      if (y > doc.internal.pageSize.getHeight() - 80) {
        doc.addPage();
        y = 60;
      }
    });
    doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
  }

  private static download(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}
