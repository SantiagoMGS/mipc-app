import type { Task } from '@/types/task';

// Descarga de una tarea en Excel y PDF. Todo se genera en el navegador y las
// librerías se cargan solo al pulsar el botón, para no engordar la página.

const LOGO_URL = '/logo_mipc_tec.png';
const LOGO_RATIO = 374 / 180; // ancho / alto del PNG

const money = (value: number) =>
  `$${Math.round(value).toLocaleString('es-CO')}`;

const fullDate = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

const taskTotal = (task: Task) =>
  (task.taskItems ?? []).reduce(
    (sum, item) => sum + item.quantity * item.price,
    0
  );

// "TOUS BARRANQUILLA" → "tarea-tous-barranquilla-e142b7e5"
const fileName = (task: Task, ext: string) => {
  const slug = task.customer
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `tarea-${slug || 'sin-cliente'}-${task.id.slice(0, 8)}.${ext}`;
};

const saveBlob = (blob: Blob, name: string) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
};

// El logo es opcional: si no carga, el archivo sale sin él
const loadLogo = async (): Promise<string | null> => {
  try {
    const response = await fetch(LOGO_URL);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const statusLabel = (task: Task) => (task.isDone ? 'Completada' : 'Pendiente');
const invoiceLabel = (task: Task) =>
  task.hasInvoice ? 'Con factura' : 'Sin factura';

export async function downloadTaskExcel(task: Task): Promise<void> {
  const [{ default: ExcelJS }, logo] = await Promise.all([
    import('exceljs'),
    loadLogo(),
  ]);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'MiPC';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet('Tarea', {
    pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1 },
  });

  sheet.columns = [
    { key: 'name', width: 48 },
    { key: 'quantity', width: 12 },
    { key: 'price', width: 18 },
    { key: 'subtotal', width: 18 },
  ];

  // Filas 1-3: espacio para el logo
  let row = 1;
  if (logo) {
    const imageId = workbook.addImage({ base64: logo, extension: 'png' });
    sheet.addImage(imageId, {
      tl: { col: 0, row: 0 },
      ext: { width: 60 * LOGO_RATIO, height: 60 },
    });
    row = 5;
  }

  const title = sheet.getCell(`A${row}`);
  title.value = task.customer;
  title.font = { bold: true, size: 16 };
  sheet.mergeCells(`A${row}:D${row}`);
  row++;

  sheet.getCell(`A${row}`).value = `Tarea #${task.id.slice(0, 8)}`;
  sheet.getCell(`A${row}`).font = { color: { argb: 'FF6B7280' } };
  row += 2;

  const info: [string, string][] = [
    ['Estado', statusLabel(task)],
    ['Factura', invoiceLabel(task)],
    ['Descripción', task.description],
    ['Fecha de creación', fullDate(task.createdAt)],
    ['Última actualización', fullDate(task.updatedAt)],
  ];
  for (const [label, value] of info) {
    sheet.getCell(`A${row}`).value = label;
    sheet.getCell(`A${row}`).font = { bold: true };
    sheet.getCell(`A${row}`).alignment = { vertical: 'top' };
    const cell = sheet.getCell(`B${row}`);
    cell.value = value;
    cell.alignment = { wrapText: true, vertical: 'top' };
    sheet.mergeCells(`B${row}:D${row}`);
    // Altura aproximada para descripciones largas (Excel no la calcula sola
    // en celdas combinadas)
    const lines = value
      .split('\n')
      .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 60)), 0);
    if (lines > 1) sheet.getRow(row).height = 15 * lines;
    row++;
  }
  row++;

  // Tabla de items
  const border = { style: 'thin' as const, color: { argb: 'FFD1D5DB' } };
  const allBorders = {
    top: border,
    left: border,
    bottom: border,
    right: border,
  };
  const moneyFormat = '"$"#,##0';

  const header = sheet.getRow(row);
  header.values = ['Nombre', 'Cantidad', 'Precio unitario', 'Subtotal'];
  header.eachCell((cell, col) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1F2937' },
    };
    cell.border = allBorders;
    cell.alignment = { horizontal: col === 1 ? 'left' : 'right' };
  });
  row++;

  const items = task.taskItems ?? [];
  const firstItemRow = row;
  for (const item of items) {
    const r = sheet.getRow(row);
    r.getCell(1).value = item.name;
    r.getCell(2).value = item.quantity;
    r.getCell(3).value = item.price;
    // Fórmula, para que el subtotal se recalcule si editan la hoja
    r.getCell(4).value = {
      formula: `B${row}*C${row}`,
      result: item.quantity * item.price,
    };
    r.getCell(3).numFmt = moneyFormat;
    r.getCell(4).numFmt = moneyFormat;
    r.eachCell((cell) => (cell.border = allBorders));
    row++;
  }
  if (items.length === 0) {
    sheet.getCell(`A${row}`).value = 'No hay items asociados a esta tarea';
    sheet.getCell(`A${row}`).font = {
      italic: true,
      color: { argb: 'FF6B7280' },
    };
    sheet.mergeCells(`A${row}:D${row}`);
    row++;
  }

  const totalRow = sheet.getRow(row);
  totalRow.getCell(3).value = 'Total';
  totalRow.getCell(3).alignment = { horizontal: 'right' };
  totalRow.getCell(4).value =
    items.length > 0
      ? {
          formula: `SUM(D${firstItemRow}:D${row - 1})`,
          result: taskTotal(task),
        }
      : 0;
  totalRow.getCell(4).numFmt = moneyFormat;
  [3, 4].forEach((col) => {
    const cell = totalRow.getCell(col);
    cell.font = { bold: true };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF3F4F6' },
    };
    cell.border = allBorders;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  saveBlob(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    fileName(task, 'xlsx')
  );
}

export async function downloadTaskPdf(task: Task): Promise<void> {
  const [{ jsPDF }, { default: autoTable }, logo] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    loadLogo(),
  ]);

  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const gray = [107, 114, 128] as const;
  const dark = [31, 41, 55] as const;

  let y = margin;
  if (logo) {
    const h = 16;
    doc.addImage(logo, 'PNG', margin, y, h * LOGO_RATIO, h);
  }
  doc.setFontSize(9);
  doc.setTextColor(...gray);
  doc.text(
    `Generado el ${new Date().toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' })}`,
    pageWidth - margin,
    y + 4,
    { align: 'right' }
  );
  y += 26;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...dark);
  const titleLines = doc.splitTextToSize(task.customer, contentWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...gray);
  doc.text(
    `Tarea #${task.id.slice(0, 8)}  ·  ${statusLabel(task)}  ·  ${invoiceLabel(task)}`,
    margin,
    y
  );
  y += 10;

  const field = (label: string, value: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...dark);
    doc.text(label, margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(55, 65, 81);
    const lines = doc.splitTextToSize(value || '-', contentWidth);
    doc.text(lines, margin, y);
    y += lines.length * 5 + 4;
  };

  field('Descripción', task.description);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...dark);
  doc.text('Fecha de creación', margin, y);
  doc.text('Última actualización', margin + contentWidth / 2, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(55, 65, 81);
  doc.text(fullDate(task.createdAt), margin, y);
  doc.text(fullDate(task.updatedAt), margin + contentWidth / 2, y);
  y += 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...dark);
  doc.text('Items', margin, y);
  y += 3;

  const items = task.taskItems ?? [];
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Nombre', 'Cantidad', 'Precio unitario', 'Subtotal']],
    body:
      items.length > 0
        ? items.map((item) => [
            item.name,
            String(item.quantity),
            money(item.price),
            money(item.quantity * item.price),
          ])
        : [[{ content: 'No hay items asociados a esta tarea', colSpan: 4 }]],
    foot: [
      [
        { content: 'Total', colSpan: 3, styles: { halign: 'right' } },
        { content: money(taskTotal(task)), styles: { halign: 'right' } },
      ],
    ],
    showFoot: 'lastPage',
    theme: 'grid',
    styles: { fontSize: 10, cellPadding: 2.5, lineColor: [209, 213, 219] },
    headStyles: { fillColor: [...dark], textColor: 255, fontStyle: 'bold' },
    footStyles: {
      fillColor: [243, 244, 246],
      textColor: [...dark],
      fontStyle: 'bold',
    },
    columnStyles: {
      1: { halign: 'right', cellWidth: 24 },
      2: { halign: 'right', cellWidth: 36 },
      3: { halign: 'right', cellWidth: 36 },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index > 0) {
        data.cell.styles.halign = 'right';
      }
    },
  });

  // Número de página al pie si la tabla se partió en varias hojas
  const pages = doc.getNumberOfPages();
  if (pages > 1) {
    const pageHeight = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(...gray);
      doc.text(`Página ${i} de ${pages}`, pageWidth - margin, pageHeight - 8, {
        align: 'right',
      });
    }
  }

  doc.save(fileName(task, 'pdf'));
}
