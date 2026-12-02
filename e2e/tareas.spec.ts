import { expect, Page, test } from '@playwright/test';
import { staffApi, uniqueSuffix } from './helpers/api';
import { loginStaff } from './helpers/login';

// Los items se agregan, corrigen y quitan en la tabla del detalle, sin abrir
// el modal de "Editar"

async function createTask() {
  const api = await staffApi();
  const task = await api.post('/tasks', {
    customer: `Cliente E2E ${uniqueSuffix()}`,
    description: 'Viaje de prueba',
    items: [
      { name: 'Transporte', quantity: 1, price: 50000 },
      { name: 'Hotel', quantity: 1, price: 150000 },
    ],
  });
  return { api, task };
}

const savedItems = async (
  api: Awaited<ReturnType<typeof staffApi>>,
  id: string
) =>
  (await api.get(`/tasks/${id}`)).taskItems.map(
    ({ name, quantity, price }: any) => ({ name, quantity, price })
  );

const newName = (page: Page) => page.getByLabel('Nombre del item nuevo');
const newQuantity = (page: Page) => page.getByLabel('Cantidad del item nuevo');
const newPrice = (page: Page) => page.getByLabel('Precio del item nuevo');
const editName = (page: Page) => page.getByLabel('Nombre del item en edición');
const editQuantity = (page: Page) =>
  page.getByLabel('Cantidad del item en edición');
const editPrice = (page: Page) => page.getByLabel('Precio del item en edición');
const total = (page: Page) => page.locator('tfoot');

test.describe('en el celular', () => {
  // Tamaño de celular: ahí se reportó que los items no se podían editar
  test.use({ viewport: { width: 390, height: 844 } });

  test('se agregan, corrigen y quitan items sin abrir Editar', async ({
    page,
  }) => {
    const { api, task } = await createTask();
    await loginStaff(page);
    await page.goto(`/dashboard/tareas/${task.id}`);

    // Agregar: los campos están a la vista y se guarda con el botón
    await newName(page).fill('Almuerzo');
    await newQuantity(page).fill('3');
    await newPrice(page).fill('20000');
    await page.getByRole('button', { name: 'Añadir' }).click();
    await expect(page.getByRole('cell', { name: /^Almuerzo/ })).toBeVisible();
    // Queda lista para el siguiente
    await expect(newName(page)).toHaveValue('');
    await expect(newName(page)).toBeFocused();

    // Corregir: el lápiz abre la fila y se guarda con el chulo
    await page.getByRole('button', { name: 'Editar Hotel' }).click();
    await editName(page).fill('Hotel Normandía Gold');
    await editQuantity(page).fill('2');
    await editPrice(page).fill('180000');
    await editPrice(page).scrollIntoViewIfNeeded();
    await expect(editPrice(page)).toBeInViewport({ ratio: 1 });
    await page
      .getByRole('button', { name: 'Aceptar cambios del item' })
      .click();
    await expect(editName(page)).toHaveCount(0);
    await expect(page.getByText('Hotel Normandía Gold')).toBeVisible();

    // Quitar, con confirmación
    await page.getByRole('button', { name: 'Quitar Transporte' }).click();
    await page.getByRole('button', { name: 'Quitar', exact: true }).click();
    await expect(page.getByRole('cell', { name: /^Transporte/ })).toHaveCount(
      0
    );

    expect(await savedItems(api, task.id)).toEqual([
      { name: 'Hotel Normandía Gold', quantity: 2, price: 180000 },
      { name: 'Almuerzo', quantity: 3, price: 20000 },
    ]);
    await expect(total(page)).toContainText('$420.000');
  });

  test('no guarda un item con la cantidad vacía', async ({ page }) => {
    const { api, task } = await createTask();
    await loginStaff(page);
    await page.goto(`/dashboard/tareas/${task.id}`);

    await page.getByRole('button', { name: 'Editar Transporte' }).click();
    await editQuantity(page).fill('');
    await page
      .getByRole('button', { name: 'Aceptar cambios del item' })
      .click();
    await expect(
      page.getByText(/La cantidad debe ser un número entero de al menos 1/)
    ).toBeVisible();

    // Lo mismo al agregar sin precio
    await newName(page).fill('Sin precio');
    await page.getByRole('button', { name: 'Añadir' }).click();
    await expect(page.getByText(/El precio es requerido/)).toBeVisible();

    expect(await savedItems(api, task.id)).toEqual([
      { name: 'Transporte', quantity: 1, price: 50000 },
      { name: 'Hotel', quantity: 1, price: 150000 },
    ]);
  });
});

test('en el computador se cargan varios items seguidos con Enter', async ({
  page,
}) => {
  const { api, task } = await createTask();
  await loginStaff(page);
  await page.goto(`/dashboard/tareas/${task.id}`);

  for (const [name, quantity, price] of [
    ['Cable UTP', '2', '85000'],
    ['Conectores RJ45', '50', '900'],
  ]) {
    await newName(page).fill(name);
    await newQuantity(page).fill(quantity);
    await newPrice(page).fill(price);
    await newPrice(page).press('Enter');
    await expect(page.getByRole('cell', { name, exact: true })).toBeVisible();
    await expect(newName(page)).toBeFocused();
  }

  // Esc descarta la corrección
  await page.getByRole('cell', { name: 'Hotel', exact: true }).hover();
  await page.getByRole('button', { name: 'Editar Hotel' }).click();
  await editPrice(page).fill('1');
  await editPrice(page).press('Escape');
  await expect(editPrice(page)).toHaveCount(0);

  expect(await savedItems(api, task.id)).toEqual([
    { name: 'Transporte', quantity: 1, price: 50000 },
    { name: 'Hotel', quantity: 1, price: 150000 },
    { name: 'Cable UTP', quantity: 2, price: 85000 },
    { name: 'Conectores RJ45', quantity: 50, price: 900 },
  ]);
  await expect(total(page)).toContainText('$415.000');

  // "Editar" queda para los datos de la tarea, sin items
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Editar Tarea' })
  ).toBeVisible();
  await expect(page.getByPlaceholder('Nombre del item')).toHaveCount(0);
});
