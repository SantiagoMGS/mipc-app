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

// PNG de 2x2 rojo: alcanza para comprobar que la foto se ve
const PHOTO = {
  name: 'recibo.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==',
    'base64'
  ),
};

test.describe('fotos de los items en el celular', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('la cámara toma la foto de un item, se ve en grande y se quita', async ({
    page,
  }) => {
    const { api, task } = await createTask();
    await loginStaff(page);
    await page.goto(`/dashboard/tareas/${task.id}`);

    // El selector abre la cámara trasera del celular
    const input = page.getByLabel('Archivo de la foto de Hotel', {
      exact: true,
    });
    await expect(input).toHaveAttribute('capture', 'environment');
    await expect(
      page.getByRole('button', { name: 'Tomar foto de Hotel' })
    ).toBeVisible();
    await input.setInputFiles(PHOTO);

    const thumb = page.getByRole('button', { name: 'Ver foto de Hotel' });
    await expect(thumb).toBeVisible();
    const hotel = (await api.get(`/tasks/${task.id}`)).taskItems[1];
    expect(hotel.photoUploadedAt).toEqual(expect.any(String));

    await thumb.click();
    const big = page.getByRole('img', { name: 'Foto de Hotel' });
    await expect(big).toBeVisible();
    expect(
      await big.evaluate((img: HTMLImageElement) => img.naturalWidth)
    ).toBe(2);

    await page.getByRole('button', { name: 'Quitar foto' }).click();
    await page.getByRole('button', { name: 'Sí, quitar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Tomar foto de Hotel' })
    ).toBeVisible();
    expect(
      (await api.get(`/tasks/${task.id}`)).taskItems[1].photoUploadedAt
    ).toBeNull();
  });

  test('al agregar un item se le puede tomar la foto antes de guardarlo', async ({
    page,
  }) => {
    const { api, task } = await createTask();
    await loginStaff(page);
    await page.goto(`/dashboard/tareas/${task.id}`);

    await page
      .getByLabel('Archivo de la foto del item nuevo', { exact: true })
      .setInputFiles(PHOTO);
    await expect(
      page.getByRole('button', { name: 'Tomar otra foto para el item nuevo' })
    ).toBeVisible();
    await newName(page).fill('Peaje');
    await newPrice(page).fill('12000');
    await page.getByRole('button', { name: 'Añadir' }).click();

    await expect(
      page.getByRole('button', { name: 'Ver foto de Peaje' })
    ).toBeVisible();
    // La fila de agregar queda limpia, sin la foto
    await expect(
      page.getByRole('button', { name: 'Tomar foto del item nuevo' })
    ).toBeVisible();
    const peaje = (await api.get(`/tasks/${task.id}`)).taskItems[2];
    expect(peaje.name).toBe('Peaje');
    expect(peaje.photoUploadedAt).toEqual(expect.any(String));
  });
});
