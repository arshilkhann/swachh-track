import { expect, test, type APIResponse, type Page, type Response } from '@playwright/test';
import QRCode from 'qrcode';

const api = process.env.VITE_API_URL ?? 'http://localhost:4000/api/v1';
const seedPassword = process.env.SEED_PASSWORD ?? 'password123';
const accounts = {
  CITIZEN: 'priya.deshmukh@nashik.example',
  SUPERVISOR: 'rajesh.kulkarni@nmc.gov.in',
  DRIVER: 'santosh.pawar@nmc.gov.in',
  ADMIN: 'sunita.jadhav@nmc.gov.in',
};

async function useQrCamera(page: Page, qrCode: string) {
  const imageUrl = await QRCode.toDataURL(qrCode, { width: 480, margin: 4 });
  await page.evaluate(url => {
    navigator.mediaDevices.getUserMedia = async () => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      const stream = canvas.captureStream(10);
      const track = stream.getVideoTracks()[0];
      const timer = window.setInterval(() => {
        if (track.readyState === 'ended') window.clearInterval(timer);
        else context.drawImage(image, 0, 0);
      }, 100);
      return stream;
    };
  }, imageUrl);
}

async function signInFromBrowser(page: Page, email: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(seedPassword);
  await page.locator('button[type=submit]').click();
  await expect(page.locator('input[type=email]')).toHaveCount(0);
}

async function dataFrom(response: APIResponse | Response, status = 200) {
  expect(response.status(), `${response.url()} ${await response.text()}`).toBe(status);
  return (await response.json()).data;
}

for (const [role, email] of Object.entries(accounts)) {
  test(`renders and restores the ${role} portal`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && !message.text().includes('Failed to load resource')) {
        errors.push(message.text());
      }
    });
    page.on('requestfailed', request => {
      const reason = request.failure()?.errorText;
      if (request.url().startsWith(api) && reason !== 'net::ERR_ABORTED') errors.push(`${request.url()} ${reason}`);
    });
    page.on('response', response => {
      if (response.url().startsWith(api) && response.status() >= 400) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.locator('input[type=email]').fill(email);
    await page.locator('input[type=password]').fill(seedPassword);
    const login = page.waitForResponse(response => response.url() === `${api}/auth/login`);
    await page.locator('button[type=submit]').click();
    expect((await dataFrom(await login)).user.role).toBe(role);
    await expect(page.locator('input[type=email]')).toHaveCount(0);
    await expect(page.locator('main').first()).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: /could not/ })).toHaveCount(0);
    const restore = page.waitForResponse(response => response.url() === `${api}/users/me`);
    await page.reload();
    expect((await dataFrom(await restore)).user.role).toBe(role);
    await expect(page.getByText('Restoring your session…')).toHaveCount(0);
    await expect(page.getByRole('alert').filter({ hasText: /could not/ })).toHaveCount(0);
    if (role === 'ADMIN') {
      const staffEmail = `staff-${crypto.randomUUID()}@example.test`;
      const initialPassword = crypto.randomUUID();
      await page.getByRole('button', { name: 'Add record', exact: true }).click();
      await page.getByPlaceholder('e.g., Suresh Patil').fill('Smoke Test Staff');
      await page.getByPlaceholder('suresh.patil@nmc.gov.in').fill(staffEmail);
      await page.getByLabel('Initial password').fill(initialPassword);
      const staffCreation = page.waitForResponse(response => response.url() === `${api}/admin/users`
        && response.request().method() === 'POST');
      await page.locator('button[type=submit]').click();
      const { user } = await dataFrom(await staffCreation, 201);
      expect(user.email).toBe(staffEmail);
      expect(user.passwordHash).toBeUndefined();
      await expect(page.getByText(staffEmail, { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Audit Log', exact: true }).click();
      await expect(page.locator('tbody tr').first()).toBeVisible();
      await page.getByRole('button', { name: 'Reports & Analytics', exact: true }).click();
      await expect(page.getByText('Loading report…')).toHaveCount(0);
      await expect(page.getByRole('alert')).toHaveCount(0);
    }
    await page.getByRole('button', { name: 'Sign out', exact: true }).first().click();
    await expect(page.locator('input[type=email]')).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('registers and submits a camera complaint from the citizen portal', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Public navigation' })
    .getByRole('button', { name: 'Register as citizen', exact: true }).click();
  await page.getByPlaceholder('e.g., John Doe').fill('Browser Citizen');
  await page.locator('input[type=email]').fill(`browser-${crypto.randomUUID()}@example.test`);
  await page.getByPlaceholder('+91 98230 00000').fill('9876543210');
  await page.getByPlaceholder('Minimum 8 characters').fill(crypto.randomUUID());
  await page.locator('button[type=submit]').click();
  await page.getByRole('button', { name: 'Report waste issue', exact: true }).click();
  await page.locator('textarea').fill('Browser smoke test for geotagged photo evidence.');
  await page.getByRole('combobox', { name: 'NMC division', exact: true }).selectOption('Panchavati');
  await page.getByLabel('Area / Locality *', { exact: true }).fill('Ramkund Gate');
  await page.getByRole('button', { name: 'Open Geotag Camera' }).click();
  await page.waitForFunction(() => (document.querySelector('video')?.readyState ?? 0) >= 2);
  await page.getByRole('button', { name: 'Capture Geotagged Photo' }).click();
  const creation = page.waitForResponse(response => response.url() === `${api}/complaints` && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Submit complaint', exact: true }).click();
  const { complaint } = await dataFrom(await creation, 201);
  expect(complaint.beforeEvidenceId).toBeTruthy();
  await page.getByRole('button', { name: 'Track complaint status' }).click();
  await expect(page.getByText(complaint.reference, { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Submitted', { exact: true }).first()).toBeVisible();
});

test('shows a recovery screen when the old complaint mapper drops ward fields', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.route(/\/src\/api\/complaints\.ts(?:\?|$)/, async route => {
    const response = await route.fetch();
    const source = await response.text();
    const legacy = source.replace('ward: c.ward,', 'ward: c.wardLabel,')
      .replace('area: c.area,', 'area: c.areaLabel,');
    expect(legacy).not.toBe(source);
    await route.fulfill({ response, body: legacy });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.locator('input[type=email]').fill(accounts.CITIZEN);
  await page.locator('input[type=password]').fill(seedPassword);
  await page.locator('button[type=submit]').click();
  await expect(page.getByRole('heading', { name: 'Swachh Track could not display this page' })).toBeVisible();
  await expect.poll(() => errors.join('\n')).toContain("Cannot read properties of undefined (reading 'split')");
});

test('persists a complaint through review, assignment, evidence and verification', async ({ request, browser }) => {
  test.setTimeout(60000);
  const email = `workflow-${crypto.randomUUID()}@example.test`;
  const password = crypto.randomUUID();
  const login = async (email: string, password = seedPassword) =>
    dataFrom(await request.post(`${api}/auth/login`, { data: { email, password } }));
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const registered = await dataFrom(await request.post(`${api}/auth/register`, {
    data: { name: 'Workflow Citizen', email, phone: '9876543210', password },
  }), 201);
  expect(registered.user.role).toBe('CITIZEN');
  const citizen = await login(email, password);
  const driver = await login(accounts.DRIVER);
  const admin = await login(accounts.ADMIN);
  const citizenHeaders = auth(citizen.accessToken);
  const driverHeaders = auth(driver.accessToken);
  const adminHeaders = auth(admin.accessToken);
  const bootstrap = await dataFrom(await request.get(`${api}/master/bootstrap`, { headers: adminHeaders }));
  const ward = bootstrap.wards.find((item: { areas: string[] }) => item.areas.length > 0);
  const category = bootstrap.wasteCategories.find((item: { key: string }) => item.key === 'overflow');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/6VQAAAAASUVORK5CYII=', 'base64');
  const upload = async (headers: typeof citizenHeaders, kind: string) =>
    (await dataFrom(await request.post(`${api}/evidence/upload`, {
      headers,
      multipart: { kind, file: { name: 'evidence.png', mimeType: 'image/png', buffer: png } },
    }), 201)).evidence;
  const before = await upload(citizenHeaders, 'BEFORE');
  const { complaint } = await dataFrom(await request.post(`${api}/complaints`, {
    headers: citizenHeaders,
    data: {
      categoryKey: category.key, wasteType: category.defaultWasteType,
      title: 'Workflow smoke test', description: 'Waste collection is required at this location.',
      ward: ward.code, area: ward.areas[0], beforeEvidenceId: before.id, latitude: 19.9975, longitude: 73.7898,
    },
  }), 201);
  expect(complaint.status).toBe('SUBMITTED');
  const detail = `${api}/complaints/${complaint.id}`;
  const operations = `${api}/operations/complaints/${complaint.id}`;
  expect((await request.post(`${operations}/verify`, { headers: citizenHeaders, data: {} })).status()).toBe(403);
  const supervisorPage = await browser.newPage();
  await signInFromBrowser(supervisorPage, accounts.SUPERVISOR);
  await supervisorPage.getByRole('navigation', { name: 'Supervisor navigation' }).getByText('Complaint Queue', { exact: true }).click();
  const complaintRow = supervisorPage.getByRole('row').filter({ hasText: complaint.reference });
  await complaintRow.getByRole('button').click();
  await supervisorPage.getByLabel('Internal review note').fill('Confirm the collection crew and vehicle.');
  const reviewResponse = supervisorPage.waitForResponse(`${operations}/review`);
  await supervisorPage.getByRole('button', { name: 'Save review' }).click();
  const review = await dataFrom(await reviewResponse);
  expect(review.complaint.status).toBe('UNDER_REVIEW');
  const vehicle = bootstrap.vehicles.find((item: { registration: string }) => item.registration === driver.user.vehicleNumber);
  const selects = supervisorPage.locator('select');
  await selects.nth(1).selectOption(driver.user.id);
  await selects.nth(2).selectOption(vehicle.id);
  const assignmentResponse = supervisorPage.waitForResponse(`${operations}/assign`);
  await supervisorPage.getByRole('button', { name: 'Confirm assignment' }).click();
  const assignment = await dataFrom(await assignmentResponse);
  expect(assignment.complaint.status).toBe('ASSIGNED');
  const task = `${api}/driver/tasks/${complaint.id}`;
  expect((await dataFrom(await request.get(`${api}/driver/tasks`, { headers: driverHeaders }))).tasks)
    .toEqual(expect.arrayContaining([expect.objectContaining({ id: complaint.id })]));
  const tagResponse = supervisorPage.waitForResponse(`${operations}/check-in-tag`);
  await supervisorPage.getByRole('button', { name: 'Generate task QR' }).click();
  const { qrCode } = await dataFrom(await tagResponse);
  await expect(supervisorPage.getByRole('img', { name: /Check-in QR for/ })).toBeVisible();
  const driverPage = await browser.newPage();
  await driverPage.context().grantPermissions(['geolocation']);
  await driverPage.context().setGeolocation({ latitude: 19.9975, longitude: 73.7898, accuracy: 10 });
  await signInFromBrowser(driverPage, accounts.DRIVER);
  await driverPage.locator('article').filter({ hasText: complaint.reference }).getByRole('button').click();
  const startResponse = driverPage.waitForResponse(`${task}/start`);
  await useQrCamera(driverPage, qrCode);
  await driverPage.getByRole('button', { name: 'Scan task QR with camera' }).click();
  expect((await dataFrom(await startResponse)).complaint.status).toBe('IN_PROGRESS');
  await driverPage.locator('input[type=file]').setInputFiles({ name: 'evidence.png', mimeType: 'image/png', buffer: png });
  await driverPage.locator('textarea').first().fill('Waste collected.');
  const completionResponse = driverPage.waitForResponse(`${task}/evidence`);
  await driverPage.getByRole('button', { name: 'Submit for verification' }).click();
  const completed = await dataFrom(await completionResponse);
  expect(completed.complaint.status).toBe('PENDING_VERIFICATION');
  await supervisorPage.getByRole('navigation', { name: 'Supervisor navigation' }).getByText('Complaint Queue', { exact: true }).click();
  await complaintRow.getByRole('button', { name: /verify/i }).click();
  await expect(supervisorPage.getByRole('img', { name: 'After cleanup driver evidence photo' })).toBeVisible();
  const verificationResponse = supervisorPage.waitForResponse(`${operations}/verify`);
  await supervisorPage.getByRole('button', { name: 'Approve resolution' }).click();
  await dataFrom(await verificationResponse);
  const resolved = (await dataFrom(await request.get(detail, { headers: citizenHeaders }))).complaint;
  expect(resolved.status).toBe('RESOLVED');
  expect(resolved.timeline.map((item: { newStatus: string }) => item.newStatus))
    .toEqual(expect.arrayContaining(['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'RESOLVED']));
  for (const id of [before.id, completed.complaint.afterEvidenceId]) {
    const downloaded = await request.get(`${api}/evidence/${id}/file`, { headers: citizenHeaders });
    expect(downloaded.status()).toBe(200);
    expect(await downloaded.body()).toEqual(png);
  }
  for (const [path, headers] of [
    ['notifications', citizenHeaders], ['reports/summary', adminHeaders], ['audit', adminHeaders],
  ] as const) {
    await dataFrom(await request.get(`${api}/${path}`, { headers }));
  }
  expect((await request.post(`${api}/auth/logout`, {
    headers: citizenHeaders, data: { refreshToken: citizen.refreshToken },
  })).ok()).toBe(true);
  expect((await request.post(`${api}/auth/refresh`, { data: { refreshToken: citizen.refreshToken } })).status()).toBe(401);

  const pickup = await dataFrom(await request.post(`${api}/events`, {
    headers: auth(registered.accessToken),
    data: {
      eventName: 'Workflow community cleanup', eventDate: '2027-01-10', timeWindow: '09:00–11:00',
      guestScale: '50–100 guests', wasteType: 'DRY', ward: ward.code,
      areaAddress: `${ward.areas[0]} community hall`, vehicleReg: driver.user.vehicleNumber,
    },
  }), 201);
  await supervisorPage.getByRole('navigation', { name: 'Supervisor navigation' })
    .getByText('Operations Dashboard', { exact: true }).click();
  const pickupRow = supervisorPage.getByRole('row').filter({ hasText: pickup.event.reference });
  await pickupRow.getByRole('combobox').selectOption(driver.user.id);
  const pickupApproval = supervisorPage.waitForResponse(`${api}/events/${pickup.event.id}/approve`);
  await pickupRow.getByRole('button', { name: /approve/i }).click();
  expect((await dataFrom(await pickupApproval)).event.status).toBe('DISPATCH_APPROVED');
  await supervisorPage.close();
  await driverPage.close();
});

test('checks route QR from camera and shows driver GPS in the citizen tracker', async ({ page, request, browser }) => {
  test.setTimeout(60000);
  await signInFromBrowser(page, accounts.DRIVER);
  await page.getByRole('button', { name: /stop qr check.in/i }).first().click();
  await expect(page.locator('input[type=file]')).toHaveCount(0);
  const endpoint = `${api}/driver/routes/scan-qr`;
  await useQrCamera(page, 'NMC-QR-W04-04');
  const scanResponse = page.waitForResponse(endpoint);
  await page.getByRole('button', { name: 'Start Camera' }).click();
  const first = await dataFrom(await scanResponse);
  await expect(page.getByText(/marked visited|already verified/i).first()).toBeVisible();
  expect(first.visitedAtIst).toBeTruthy();
  expect(first.route.stops.every((stop: { qrStopCode: string }) => stop.qrStopCode === '')).toBe(true);

  const other = await dataFrom(await request.post(`${api}/auth/login`, {
    data: { email: 'mahesh.shinde@nmc.gov.in', password: seedPassword },
  }));
  const wrongVehicle = await request.post(endpoint, {
    headers: { Authorization: `Bearer ${other.accessToken}` },
    data: { qrCode: 'NMC-QR-W04-04', latitude: 19.9975, longitude: 73.7898, accuracy: 10 },
  });
  expect(wrongVehicle.status()).toBe(403);

  const citizen = await browser.newPage();
  await signInFromBrowser(citizen, accounts.CITIZEN);
  await citizen.getByRole('button', { name: 'Track Live Vehicle', exact: true }).click();
  const gpsResponse = page.waitForResponse(response => response.url().endsWith('/gps'));
  await page.getByRole('button', { name: 'Share Live GPS' }).first().click();
  const { route } = await dataFrom(await gpsResponse);
  expect(route.gpsReportedAt).toBeTruthy();
  await expect(citizen.getByRole('status').filter({ hasText: /vehicle is near Ramkund Gate/i })).toBeVisible({ timeout: 16000 });
  const nextStop = route.stops.find((stop: { stopName: string }) => stop.stopName === 'Makhmalabad Naka');
  await page.context().setGeolocation({ latitude: nextStop.lat, longitude: nextStop.lng, accuracy: 10 });
  await expect(citizen.getByRole('status').filter({ hasText: /vehicle is near Makhmalabad Naka/i })).toBeVisible({ timeout: 25000 });
  await citizen.close();
});
