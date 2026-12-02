import { expect, Page, test } from '@playwright/test';
import { loginStaff } from './helpers/login';

// El panel del personal se instala como app (PWA), aparte del portal de
// clientes. Que Chrome la dé por instalable se revisó con DevTools contra el
// build de producción: aquí, el manifest y el aviso para instalarla.

test.use({ viewport: { width: 390, height: 844 } });

const manifestOf = async (page: Page) => {
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const response = await page.request.get(href!);
  expect(response.ok()).toBe(true);
  return { href, manifest: await response.json() };
};

// Chrome dispara beforeinstallprompt solo cuando decide que la app es
// instalable (en pruebas no pasa): se simula con lo que usa la app
const offerInstall = (page: Page) =>
  page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: async () => {
        (window as any).__prompted = true;
      },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    window.dispatchEvent(event);
  });

test('el panel y el portal tienen cada uno su manifest', async ({ page }) => {
  await page.goto('/login');
  const panel = await manifestOf(page);
  expect(panel.href).toBe('/manifest-panel.webmanifest');
  expect(panel.manifest).toMatchObject({
    short_name: 'MiPC Gestión',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
  });
  // El manifest se pide sin sesión: no puede caer en el middleware
  expect(
    panel.manifest.icons.map((icon: { sizes: string }) => icon.sizes)
  ).toEqual(expect.arrayContaining(['192x192', '512x512']));

  await page.goto('/portal/login');
  const portal = await manifestOf(page);
  expect(portal.href).toBe('/manifest-portal.webmanifest');
  expect(portal.manifest.start_url).toBe('/portal');
});

test('en el inicio del panel se ofrece instalar la app', async ({ page }) => {
  await loginStaff(page);
  await page.goto('/dashboard');
  await page.evaluate(() =>
    localStorage.removeItem('mipcPanelInstallBannerDismissed')
  );
  await page.reload();
  await offerInstall(page);

  await expect(page.getByText('Instala MiPC Gestión')).toBeVisible();
  await page.getByRole('button', { name: 'Instalar', exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => (window as any).__prompted))
    .toBe(true);
  await expect(page.getByText('Instala MiPC Gestión')).toHaveCount(0);

  // Descartado no vuelve a salir, pero sigue el botón en el login
  await page.reload();
  await offerInstall(page);
  await page.getByRole('button', { name: 'No mostrar de nuevo' }).click();
  await page.reload();
  await offerInstall(page);
  await expect(page.getByText('Instala MiPC Gestión')).toHaveCount(0);
  // Solo en el inicio del panel, no en las demás páginas
  await page.goto('/dashboard/tareas');
  await offerInstall(page);
  await expect(page.getByText('Instala MiPC Gestión')).toHaveCount(0);
});
