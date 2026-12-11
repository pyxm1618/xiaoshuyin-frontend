import { readConfiguredTransport } from '../../configured-api';
import type { Transport } from '../../transport/index';
import type { ParticipationEntry } from '../participation/screen';

interface ParticipationComponent {
  configure(transport: Transport, entry: ParticipationEntry): void;
  clear(): void;
}

Page({
  data: { ready: false, unavailable: false },
  inviteToken: undefined as string | undefined,
  sequence: 0,

  onLoad(query): void {
    // Launch data conveys the public invitation locator only.
    const token: unknown = query?.inviteToken;
    if (typeof token === 'string' && token.trim() && token.length <= 256) this.inviteToken = token;
  },

  onShow(): void {
    const token = this.inviteToken;
    const sequence = ++this.sequence;
    if (!token) {
      this.setData({ ready: false, unavailable: true });
      return;
    }
    readConfiguredTransport(transport => {
      if (sequence !== this.sequence) return;
      if (!transport) {
        this.setData({ ready: false, unavailable: true });
        return;
      }
      this.setData({ ready: true, unavailable: false }, () => {
        if (sequence === this.sequence) this.participationComponent()?.configure(transport, { inviteToken: token });
      });
    });
  },

  participationComponent(): ParticipationComponent | undefined {
    const child: unknown = this.selectComponent('#participation');
    if (child && typeof child === 'object' && 'configure' in child && 'clear' in child
      && typeof child.configure === 'function' && typeof child.clear === 'function') {
      return child as ParticipationComponent;
    }
    return undefined;
  },

  clearInvitationView(): void {
    this.sequence++;
    this.participationComponent()?.clear();
    this.setData({ ready: false, unavailable: false });
  },

  onHide(): void {
    this.clearInvitationView();
  },

  onUnload(): void {
    this.inviteToken = undefined;
    this.clearInvitationView();
  },

  leaveInvitation(): void {
    this.inviteToken = undefined;
    this.clearInvitationView();
    if (getCurrentPages().length > 1) {
      wx.navigateBack({ delta: 1 });
    } else {
      wx.reLaunch({ url: '/pages/family-entry/index' });
    }
  },
});
