import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

interface TestGroup {
  id: string;
  members: { id: string; name: string }[];
}

async function createGroup(
  request: APIRequestContext,
  names = ['Asha', 'Ben', 'Chai'],
): Promise<TestGroup> {
  const res = await request.post('/api/groups', { data: { name: 'Trip', members: names } });
  expect(res.status()).toBe(201);
  return (await res.json()).group as TestGroup;
}

async function addEqualExpense(page: Page, groupId: string, title: string, amount: string) {
  await page.goto(`/g/${groupId}/expenses/new`);
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Amount', { exact: true }).fill(amount);
  await page.getByRole('button', { name: 'Add expense' }).click();
  await expect(page.getByRole('link', { name: new RegExp(title) })).toBeVisible();
}

async function savePaid(page: Page, member: string) {
  const saved = page.waitForResponse((r) => r.url().endsWith('/paid') && r.status() === 200);
  await page.getByRole('button', { name: `Save ${member}` }).click();
  await saved;
}

test('creates a group with three members and lands on the group page', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Group name').fill('Goa trip');
  await page.getByLabel('Member 1 name').fill('Asha');
  await page.getByRole('button', { name: 'Add member' }).click();
  await page.getByLabel('Member 2 name').fill('Ben');
  await page.getByRole('button', { name: 'Add member' }).click();
  await page.getByLabel('Member 3 name').fill('Chai');
  await page.getByRole('button', { name: 'Create group' }).click();
  await expect(page).toHaveURL(/\/g\/[\w-]+$/);
  await expect(page.getByRole('heading', { name: 'Goa trip' })).toBeVisible();
  await expect(page.getByText(/No expenses yet/)).toBeVisible();
});

test('adds an equal expense and shows the 333.34/333.33/333.33 split', async ({
  page,
  request,
}) => {
  const group = await createGroup(request);
  await page.goto(`/g/${group.id}/expenses/new`);
  await page.getByLabel('Title').fill('Hotel');
  await page.getByLabel('Amount', { exact: true }).fill('1000');
  await expect(page.getByText('Rs 333.34')).toBeVisible();
  await expect(page.getByText('Rs 333.33')).toHaveCount(2);
  await page.getByRole('button', { name: 'Add expense' }).click();
  const row = page.getByRole('link', { name: /Hotel/ });
  await expect(row).toContainText('Paid by Asha');
  await expect(row).toContainText('Rs 1,000.00');
  await expect(row).toContainText('0/2 paid');
});

test('advanced split reports remaining, over and fully assigned', async ({ page, request }) => {
  const group = await createGroup(request);
  await page.goto(`/g/${group.id}/expenses/new`);
  await page.getByLabel('Title').fill('Dinner');
  await page.getByLabel('Amount', { exact: true }).fill('100');
  await page.getByRole('button', { name: 'Advanced' }).click();
  const save = page.getByRole('button', { name: 'Add expense' });
  await expect(page.getByText(/Fully assigned/)).toBeVisible();

  await page.getByLabel('Amount for Asha').fill('50');
  await page.getByLabel('Amount for Ben').fill('30');
  await page.getByLabel('Amount for Chai').fill('10');
  await expect(page.getByText(/Rs 10\.00 remaining/)).toBeVisible();
  await expect(save).toBeDisabled();

  await page.getByLabel('Amount for Chai').fill('30');
  await expect(page.getByText(/Rs 10\.00 over/)).toBeVisible();
  await expect(save).toBeDisabled();

  await page.getByLabel('Amount for Chai').fill('20');
  await expect(page.getByText(/Fully assigned/)).toBeVisible();
  await save.click();
  await expect(page.getByRole('link', { name: /Dinner/ })).toBeVisible();
});

test('ticking a paid checkbox updates the counter and the balances', async ({ page, request }) => {
  const group = await createGroup(request);
  await addEqualExpense(page, group.id, 'Hotel', '1000');
  await page.getByRole('link', { name: /Hotel/ }).click();
  await expect(page.getByText('0 of 2 paid · Rs 666.66 outstanding')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Ben paid Asha' }).click();
  await savePaid(page, 'Ben');
  await expect(page.getByText('1 of 2 paid · Rs 333.33 outstanding')).toBeVisible();

  await page.goto(`/g/${group.id}?tab=balances`);
  await expect(page.getByText('Chai pays Asha Rs 333.33')).toBeVisible();
  await expect(page.getByRole('row', { name: /Asha/ })).toContainText('+Rs 333.33 owed');
  await expect(page.getByRole('row', { name: /Chai/ })).toContainText('-Rs 333.33 owes');
});

test('editing an expense previews which paid shares reset', async ({ page, request }) => {
  const group = await createGroup(request);
  await addEqualExpense(page, group.id, 'Hotel', '1000');
  await page.getByRole('link', { name: /Hotel/ }).click();
  await page.getByRole('checkbox', { name: 'Ben paid Asha' }).click();
  await savePaid(page, 'Ben');
  await expect(page.getByText(/1 of 2 paid/)).toBeVisible();
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByText('No paid shares will be reset.')).toBeVisible();
  await page.getByLabel('Amount', { exact: true }).fill('1200');
  await expect(page.getByText('Will reset to unpaid: Ben.')).toBeVisible();
});

test('deleting an expense asks for confirmation', async ({ page, request }) => {
  const group = await createGroup(request);
  await addEqualExpense(page, group.id, 'Hotel', '1000');
  await page.getByRole('link', { name: /Hotel/ }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Hotel' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText(/No expenses yet/)).toBeVisible();
});

test('share dialog warns that anyone with the link can edit', async ({ page, request }) => {
  const group = await createGroup(request);
  await page.goto(`/g/${group.id}`);
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByRole('dialog')).toContainText('Anyone with this link can edit');
});

test('unknown group shows Group not found', async ({ page }) => {
  await page.goto('/g/doesnotexist');
  await expect(page.getByRole('heading', { name: 'Group not found' })).toBeVisible();
});

test('renames and adds members', async ({ page, request }) => {
  const group = await createGroup(request);
  await page.goto(`/g/${group.id}?tab=members`);
  await page.getByRole('button', { name: 'Rename Chai' }).click();
  await page.getByLabel('New name for Chai').fill('Chaitra');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Chaitra')).toBeVisible();
  await page.getByLabel('Add a member').fill('Dev');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Dev', { exact: true })).toBeVisible();
});
