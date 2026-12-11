export function createKey(): Promise<string | undefined> {
  if (typeof wx.getRandomValues !== 'function') return Promise.resolve(undefined);
  return new Promise(resolve => wx.getRandomValues({
    length: 16,
    success({ randomValues }) {
      resolve(Array.from(new Uint8Array(randomValues), byte => byte.toString(16).padStart(2, '0')).join(''));
    },
    fail() { resolve(undefined); },
  }));
}
