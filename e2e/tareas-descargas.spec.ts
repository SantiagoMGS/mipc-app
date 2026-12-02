import { expect, test } from '@playwright/test';
import ExcelJS from 'exceljs';
import { readFile } from 'fs/promises';
import { staffApi, uniqueSuffix } from './helpers/api';
import { loginStaff } from './helpers/login';

test('la tarea se descarga en Excel y en PDF con sus items y el total', async ({
  page,
}) => {
  const api = await staffApi();
  const customer = `Cliente Descarga ${uniqueSuffix()}`;
  const task = await api.post('/tasks', {
    customer,
    description: 'Primer viaje de cableado, revisión de la red',
    items: [
      { name: 'VUELOS MEDELLIN BARRANQUILLA', quantity: 1, price: 1014740 },
      { name: 'VUELOS BARRANQUILLA MEDELLIN', quantity: 2, price: 376250 },
      { name: 'hotel noche', quantity: 1, price: 233000 },
    ],
  });

  await loginStaff(page);
  await page.goto(`/dashboard/tareas/${task.id}`);

  // Excel
  const [excel] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar en Excel' }).click(),
  ]);
  expect(excel.suggestedFilename()).toBe(
    `tarea-${customer.toLowerCase().replace(/ /g, '-')}-${task.id.slice(0, 8)}.xlsx`
  );
  const workbook = new ExcelJS.Workbook();
  // Los tipos de exceljs esperan el Buffer de @types/node viejo
  const xlsx = await readFile(await excel.path());
  await workbook.xlsx.load(
    xlsx as unknown as Parameters<typeof workbook.xlsx.load>[0]
  );
  const sheet = workbook.getWorksheet('Tarea')!;
  const rows: unknown[][] = [];
  sheet.eachRow((row) => rows.push((row.values as unknown[]).slice(1)));
  const flat = JSON.stringify(rows);
  expect(flat).toContain(customer);
  expect(flat).toContain('revisión de la red');
  const itemRow = rows.find((r) => r[0] === 'VUELOS BARRANQUILLA MEDELLIN')!;
  expect(itemRow.slice(1, 3)).toEqual([2, 376250]);
  expect((itemRow[3] as { result: number }).result).toBe(752500);
  const totalRow = rows.find((r) => r[2] === 'Total')!;
  expect((totalRow[3] as { result: number }).result).toBe(2000240);

  // PDF
  const [pdf] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar en PDF' }).click(),
  ]);
  expect(pdf.suggestedFilename()).toMatch(/^tarea-cliente-descarga-.+\.pdf$/);
  const bytes = await readFile(await pdf.path());
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  // jsPDF no comprime el texto: se puede buscar tal cual
  const text = bytes.toString('latin1');
  expect(text).toContain(customer);
  expect(text).toContain('$2.000.240');
});
