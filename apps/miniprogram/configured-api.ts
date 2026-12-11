import { createTransport } from './transport/index';
import type { Transport } from './transport/index';

export function readConfiguredTransport(ready: (transport?: Transport, apiOrigin?: string) => void): void {
  const connect = (origin: unknown) => {
    const transport = typeof origin === 'string' && /^https:\/\/[a-z0-9.-]+(?::[0-9]+)?\/?$/i.test(origin)
      ? createTransport({ baseUrl: origin })
      : undefined;
    ready(transport, transport && typeof origin === 'string' ? origin.replace(/\/$/, '').toLowerCase() : undefined);
  };
  if (typeof wx.getExtConfigSync === 'function') {
    connect(wx.getExtConfigSync()?.xiaoshuyinApiOrigin);
  } else if (typeof wx.getExtConfig === 'function') {
    wx.getExtConfig({
      success: ({ extConfig }) => connect(extConfig?.xiaoshuyinApiOrigin),
      fail: () => connect(undefined),
    });
  } else {
    connect(undefined);
  }
}
