import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function launch(query) {
  let options;
  let readConfig;
  const child = { configure: vi.fn(), clear: vi.fn() };
  const back = vi.fn();
  vi.stubGlobal('Page', page => { options = page; });
  vi.stubGlobal('wx', {
    getExtConfig: callbacks => { readConfig = callbacks.success; },
    navigateBack: back,
  });
  vi.stubGlobal('getCurrentPages', () => [{}, {}]);
  await import('../../apps/miniprogram/pages/participation-invite/index');
  const page = {
    ...options,
    selectComponent: () => child,
    setData(update, next) {
      this.data = { ...this.data, ...update };
      next?.();
    },
  };
  page.onLoad(query);
  page.onShow();
  return { page, child, back, configure: () => readConfig?.({ extConfig: { xiaoshuyinApiOrigin: 'https://fixture.invalid' } }) };
}

it('passes only the public locator from a known invite route and clears it when leaving', async () => {
  const { page, child, back, configure } = await launch({
    inviteToken: 'synthetic-P37', accountId: 'spoof', personId: 'spoof', participationId: 'spoof', bearerToken: 'spoof',
  });
  configure();
  expect(child.configure).toHaveBeenCalledWith(expect.objectContaining({ request: expect.any(Function) }), { inviteToken: 'synthetic-P37' });
  expect(JSON.stringify(page.data)).not.toContain('synthetic-P37');
  page.leaveInvitation();
  expect(child.clear).toHaveBeenCalledOnce();
  expect(back).toHaveBeenCalledWith({ delta: 1 });
  expect(page.inviteToken).toBeUndefined();
  expect(page.data.ready).toBe(false);
});

it('ignores a configuration result after hiding the invitation', async () => {
  const { page, child, configure } = await launch({ inviteToken: 'synthetic-P37' });
  page.onHide();
  configure();
  expect(child.configure).not.toHaveBeenCalled();
  expect(page.data.ready).toBe(false);
});

it('rejects a purported identity without a valid invitation locator', async () => {
  const { page, child, configure } = await launch({ participationId: 'spoof', bearerToken: 'spoof' });
  configure();
  expect(child.configure).not.toHaveBeenCalled();
  expect(page.data.unavailable).toBe(true);
});
