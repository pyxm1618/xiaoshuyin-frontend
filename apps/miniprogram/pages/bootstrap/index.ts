Page({
  data: {
    entry: 'FE-001 bootstrap',
    sdkVersion: '',
  },

  onLoad(): void {
    const info = wx.getAppBaseInfo();
    this.setData({ sdkVersion: `SDK ${info.SDKVersion}` });
  },

  onOpenFamilyEntry(): void {
    wx.navigateTo({ url: '/pages/family-entry/index' });
  },

  onOpenProbe(): void {
    wx.navigateTo({ url: '/probes/runtime/index' });
  },

  onOpenLifecycle(): void {
    wx.navigateTo({ url: '/probes/lifecycle/index' });
  },

  onOpenBackend(): void {
    wx.navigateTo({ url: '/probes/backend/index' });
  },

  onOpenChunks(): void {
    wx.navigateTo({ url: '/probes/chunks/index' });
  },
});
