import { test, expect, shellShortcut } from './fixtures';

const metaJ = process.platform === 'darwin' ? 'Cmd + J' : process.platform === 'win32' ? 'Win + J' : 'Meta + J';

test.describe.configure({ timeout: 120_000 });

test('change keybinding is persisted and toggles shell', async ({
	page,
	extensionId,
	localTestPage,
	reactionTime
}) => {
	const base = `chrome-extension://${extensionId}`;
	const alreadyOpen = await page.context().newPage();
	await alreadyOpen.goto(localTestPage);

	await page.goto(`${base}/settings.html`);
	await page.waitForTimeout(reactionTime);

	const keyInput = page.locator('input[readonly]');
	await expect(keyInput).toHaveValue(process.platform === 'darwin' ? 'Cmd + K' : 'Ctrl + Shift + K');

	await keyInput.click();
	await page.keyboard.press('Meta+j');
	await page.waitForTimeout(reactionTime);
	await expect(keyInput).toHaveValue(metaJ);

	// The tab was already open when the setting changed: old stops, new starts.
	await alreadyOpen.keyboard.press(shellShortcut);
	await expect(alreadyOpen.locator('#browser-lambdas-shell')).toHaveCount(0);
	await alreadyOpen.keyboard.press('Meta+j');
	await expect(alreadyOpen.locator('#browser-lambdas-shell')).toBeVisible();
	await alreadyOpen.keyboard.press('Escape');

	await page.reload();
	await page.waitForTimeout(reactionTime);
	await expect(keyInput).toHaveValue(metaJ);

	await page.goto(localTestPage);
	await page.waitForTimeout(reactionTime);
	await page.keyboard.press('Meta+j');
	await expect(page.locator('#browser-lambdas-shell')).toBeVisible();
	await expect(page.frameLocator('#browser-lambdas-shell').locator('#shell-input')).toBeVisible();
	await page.keyboard.press('Escape');

	await page.goto(`${base}/settings.html`);
	await page.waitForTimeout(reactionTime);

	await keyInput.click();
	await page.keyboard.press(shellShortcut);
	await page.waitForTimeout(reactionTime);
	await page.reload();
	await page.waitForTimeout(reactionTime);
	await expect(keyInput).toHaveValue(process.platform === 'darwin' ? 'Cmd + K' : 'Ctrl + Shift + K');
});

export default test;

test('disable and re-enable shortcut in existing tabs without losing the binding', async ({ page, extensionId, localTestPage, reactionTime }) => {
	const site = await page.context().newPage();
	await site.goto(localTestPage);
	await page.goto(`chrome-extension://${extensionId}/settings.html`);
	const toggle = page.locator('#keybinding-settings').getByRole('button', { name: 'Enable key binding', exact: true });
	const binding = page.locator('#shell-keybinding');
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	await binding.click();
	await page.keyboard.press('Meta+j');
	await expect(binding).toHaveValue(metaJ);
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	await expect(binding).toBeDisabled();
	await site.keyboard.press('Meta+j');
	await expect(site.locator('#browser-lambdas-shell')).toHaveCount(0);
	await page.reload();
	await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	await expect(binding).toHaveValue(metaJ);
	await site.reload();
	await site.waitForTimeout(reactionTime);
	await site.keyboard.press('Meta+j');
	await expect(site.locator('#browser-lambdas-shell')).toHaveCount(0);
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	await site.keyboard.press('Meta+j');
	await expect(site.locator('#browser-lambdas-shell')).toBeVisible();
});

test('record exact Shift and Alt combinations and cancel without changing the shortcut', async ({ page, extensionId, localTestPage }) => {
	const site = await page.context().newPage();
	await site.goto(localTestPage);
	await page.goto(`chrome-extension://${extensionId}/settings.html`);
	const binding = page.locator('#shell-keybinding');
	const shell = site.locator('#browser-lambdas-shell');
	await binding.click();
	await page.keyboard.press('Control+Shift+k');
	await expect(binding).toHaveValue('Ctrl + Shift + K');
	await site.keyboard.press('Control+k');
	await expect(shell).toHaveCount(0);
	await site.keyboard.press('Control+Shift+k');
	await expect(shell).toBeVisible();
	await site.frameLocator('#browser-lambdas-shell').locator('#shell-input').press('Escape');
	await expect(shell).toBeHidden();

	await binding.click();
	await page.keyboard.press('Alt+Shift+j');
	const label = process.platform === 'darwin' ? 'Option + Shift + J' : 'Alt + Shift + J';
	await expect(binding).toHaveValue(label);
	await page.reload();
	await expect(binding).toHaveValue(label);
	await binding.click();
	await page.keyboard.press('Escape');
	await expect(binding).toHaveValue(label);
	await site.keyboard.press('Shift+j');
	await site.keyboard.press('Alt+j');
	await expect(shell).toBeHidden();
	await site.keyboard.press('Alt+Shift+j');
	await expect(shell).toBeVisible();
});

test('Windows settings avoid AltGr conflicts and preserve older bindings', async ({ page, extensionId }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'platform', { value: 'Win32' }));
	await page.goto(`chrome-extension://${extensionId}/settings.html`);
	const binding = page.locator('#shell-keybinding');
	await expect(binding).toHaveValue('Ctrl + Shift + K');
	await page.evaluate(() => chrome.storage.local.set({
		local_storage_key_keybinding: { meta: false, ctrl: true, key: 'j' }
	}));
	await expect(binding).toHaveValue('Ctrl + J');
	await binding.click();
	await page.keyboard.press('Control+Alt+j');
	await expect(page.locator('#keybinding-settings')).toContainText('AltGr');
	await page.reload();
	await expect(binding).toHaveValue('Ctrl + J');
});
