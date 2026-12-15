const REPORT_HEADERS = [
  'Report Code',
  'Type',
  'Status',
  'Moderation',
  'Title',
  'Item/Person',
  'Category',
  'Province',
  'District',
  'Local Level',
  'Event Date',
];

function getReportRows(reports) {
  return reports.map((report) => [
    report.reportCode || '',
    report.type || '',
    report.status || '',
    report.moderationStatus || '',
    report.title || '',
    report.itemName || '',
    report.category || '',
    report.province || '',
    report.district || '',
    report.localLevel || '',
    report.eventDate || '',
  ]);
}

export async function exportReportsToPdf(reports) {
  const [pdfModule, tableModule] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const { jsPDF } = pdfModule;
  const autoTable = tableModule.default || tableModule.autoTable;
  const pdf = new jsPDF({ orientation: 'landscape' });
  pdf.setFontSize(15);
  pdf.text('Haraayo Vetiyo Reports', 14, 16);
  autoTable(pdf, {
    head: [REPORT_HEADERS],
    body: getReportRows(reports),
    startY: 23,
    styles: { fontSize: 7, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: [0, 56, 147] },
    alternateRowStyles: { fillColor: [245, 248, 252] },
  });
  pdf.save('haraayo-vetiyo-reports.pdf');
}

export async function exportReportsToExcel(reports) {
  const { strToU8, zipSync } = await import('fflate');
  const escapeXml = (value) =>
    String(value ?? '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  const rows = [REPORT_HEADERS, ...getReportRows(reports)];
  const sheetRows = rows
    .map(
      (row, rowIndex) =>
        `<row r="${rowIndex + 1}">${row
          .map(
            (value, columnIndex) =>
              `<c r="${String.fromCharCode(65 + columnIndex)}${rowIndex + 1}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
          )
          .join('')}</row>`
    )
    .join('');
  const files = {
    '[Content_Types].xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '</Types>'
    ),
    '_rels/.rels': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>'
    ),
    'xl/workbook.xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<sheets><sheet name="Reports" sheetId="1" r:id="rId1"/></sheets></workbook>'
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '</Relationships>'
    ),
    'xl/worksheets/sheet1.xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        `<sheetData>${sheetRows}</sheetData></worksheet>`
    ),
  };
  const workbookBlob = new Blob([zipSync(files)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const downloadUrl = URL.createObjectURL(workbookBlob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = 'haraayo-vetiyo-reports.xlsx';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}
