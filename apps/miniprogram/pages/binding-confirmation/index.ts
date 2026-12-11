import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { isPairingMaterial, onsiteWindowMs } from '../identity-pairing/material';
import { createKey } from '../action-feedback/command-key';
import { pairingCommand, readPendingDeadline, submitPairing, verifiedTarget, verifyConfirmer } from './commands';
import type { BindingConfirmationContext, BindingTarget, PairingCommand, PairingDecision } from './commands';

type Stage = 'hidden' | 'closed' | 'missing' | 'loading' | 'unavailable' | 'empty' | 'review'
  | 'submitting' | 'submitted' | 'unconfirmed' | 'retry';

interface Panel {
  transport: Transport;
  context: BindingConfirmationContext;
  target?: BindingTarget;
  owner?: RequestOwner;
  pendingUntil?: number;
  challenge?: string;
  challengeUntil?: number;
  materialTimer?: ReturnType<typeof setTimeout>;
  scan?: symbol;
  command?: PairingCommand;
}

const panels = new WeakMap<object, Panel>();
const attestations = { recognizes: false, confirmsTarget: false, presentsMaterial: false };
const initial = { stage: 'hidden' as Stage, label: '', validInput: false, ...attestations,
  scanning: false, manualPairing: false, materialMessage: '' };

function forgetMaterial(panel: Panel): void {
  if (panel.materialTimer !== undefined) clearTimeout(panel.materialTimer);
  delete panel.materialTimer;
  delete panel.challenge;
  delete panel.challengeUntil;
  delete panel.scan;
}

function discardPanelInput(panel: Panel): void {
  panel.owner?.cancel();
  forgetMaterial(panel);
  delete panel.command;
  delete panel.pendingUntil;
}

Component({
  data: initial,
  methods: {
    configure(transport: Transport, context: BindingConfirmationContext, selectedTarget?: BindingTarget): void {
      if (context.readOnly) {
        this.clear();
        return;
      }
      const previous = panels.get(this);
      const target = verifiedTarget(context, selectedTarget);
      if (previous?.transport === transport && previous.context === context
        && previous.target?.familyId === target?.familyId
        && previous.target?.personId === target?.personId && previous.target?.label === target?.label) return;
      this.clear();
      panels.set(this, { transport, context, ...(target ? { target } : {}) });
      this.setData({ stage: 'closed' });
    },

    async openPairing(): Promise<void> {
      const panel = panels.get(this);
      if (!panel || this.data.stage === 'submitting') return;
      discardPanelInput(panel);
      const target = panel.target;
      if (!target) {
        this.setData({ ...initial, stage: 'missing' });
        return;
      }
      const owner = createRequestOwner();
      panel.owner = owner;
      this.setData({ ...initial, stage: 'loading' });
      const options = await verifyConfirmer(panel.transport, panel.context, owner.signal);
      const pendingUntil = options ? await readPendingDeadline(panel.transport, target, options) : undefined;
      if (!owner.active) return;
      if (pendingUntil === undefined) this.setData({ stage: 'unavailable' });
      else if (pendingUntil <= Date.now()) this.setData({ stage: 'empty' });
      else {
        panel.pendingUntil = pendingUntil;
        this.setData({ stage: 'review', label: target.label });
      }
    },

    hasPendingMaterialScope(panel: Panel): boolean {
      if (Date.now() < (panel.pendingUntil ?? 0)) return true;
      discardPanelInput(panel);
      this.setData({ ...initial, stage: 'empty' });
      return false;
    },

    scanPairing(): void {
      const panel = panels.get(this);
      if (!panel || this.data.stage !== 'review' || panel.scan || !this.hasPendingMaterialScope(panel)) return;
      forgetMaterial(panel);
      this.setData({ validInput: false, ...attestations, manualPairing: false, materialMessage: '' });
      if (typeof wx.scanCode !== 'function') {
        this.setData({ materialMessage: '当前无法打开相机。可以改用现场手输。' });
        return;
      }
      const scan = Symbol();
      panel.scan = scan;
      this.setData({ scanning: true });
      const finish = (material?: string): void => {
        if (panels.get(this) !== panel || panel.scan !== scan || this.data.stage !== 'review' || !this.hasPendingMaterialScope(panel)) return;
        delete panel.scan;
        this.setData({ scanning: false });
        if (isPairingMaterial(material)) this.acceptMaterial(panel, material);
        else this.setData({ materialMessage: '没有取得现场二维码，请重新扫描。' });
      };
      wx.scanCode({
        onlyFromCamera: true,
        scanType: ['qrCode'],
        success: response => finish(response.scanType === 'QR_CODE' ? response.result : undefined),
        fail: () => finish(),
      });
    },

    openManualPairing(): void {
      const panel = panels.get(this);
      if (!panel || this.data.stage !== 'review' || panel.scan || !this.hasPendingMaterialScope(panel)) return;
      forgetMaterial(panel);
      this.setData({ manualPairing: true, validInput: false, ...attestations, materialMessage: '' });
    },

    enterPairing(event: WechatMiniprogram.Input): void {
      const panel = panels.get(this);
      if (!panel || this.data.stage !== 'review' || !this.data.manualPairing || !this.hasPendingMaterialScope(panel)) return;
      const value: unknown = event.detail.value;
      if (isPairingMaterial(value)) this.acceptMaterial(panel, value);
      else {
        forgetMaterial(panel);
        this.setData({ validInput: false, ...attestations });
      }
    },

    acceptMaterial(panel: Panel, material: string): void {
      forgetMaterial(panel);
      panel.challenge = material;
      panel.challengeUntil = Date.now() + onsiteWindowMs;
      panel.materialTimer = setTimeout(() => {
        forgetMaterial(panel);
        this.setData({ validInput: false, ...attestations, manualPairing: false,
          materialMessage: '请重新出示并扫描现场二维码。' });
      }, onsiteWindowMs);
      this.setData({ validInput: true, ...attestations, materialMessage: '已读取现场材料。请当面核对后选择。' });
    },

    setAttestation(event: WechatMiniprogram.CheckboxGroupChange): void {
      if (this.data.stage !== 'review' || !this.data.validInput) return;
      const selected = event.detail.value;
      this.setData({
        confirmsTarget: selected.includes('target'),
        recognizes: selected.includes('recognition'),
        presentsMaterial: selected.includes('material'),
      });
    },

    affirmPairing(): Promise<void> { return this.submitDecision('AFFIRM'); },

    rejectPairing(): Promise<void> { return this.submitDecision('REJECT'); },

    async submitDecision(decision: PairingDecision): Promise<void> {
      const panel = panels.get(this);
      const target = panel?.target;
      const challenge = panel?.challenge;
      const deadline = panel?.challengeUntil ?? 0;
      if (deadline <= Date.now()) return;
      if (!panel || !target || !challenge || this.data.stage !== 'review' || !this.data.presentsMaterial) return;
      if (decision === 'AFFIRM' && (!this.data.confirmsTarget || !this.data.recognizes)) return;
      const owner = createRequestOwner();
      panel.owner?.cancel();
      panel.owner = owner;
      forgetMaterial(panel);
      this.setData({ ...initial, stage: 'submitting' });
      const options = await verifyConfirmer(panel.transport, panel.context, owner.signal);
      const pendingUntil = options ? await readPendingDeadline(panel.transport, target, options) : undefined;
      if (!owner.active) return;
      const key = pendingUntil && pendingUntil > Date.now() ? await createKey() : undefined;
      if (!owner.active) return;
      if (!options || !key || !pendingUntil || Math.min(deadline, pendingUntil) <= Date.now()) {
        this.setData({ stage: 'unconfirmed' });
        return;
      }
      const command = pairingCommand(target.personId, challenge, decision, key);
      panel.command = command;
      const outcome = await submitPairing(panel.transport, command, options);
      if (owner.active) this.showOutcome(panel, outcome);
    },

    async retryPairing(): Promise<void> {
      const panel = panels.get(this);
      const command = panel?.command;
      if (!panel || !command || this.data.stage !== 'retry') return;
      const owner = createRequestOwner();
      panel.owner?.cancel();
      panel.owner = owner;
      this.setData({ stage: 'submitting' });
      const options = await verifyConfirmer(panel.transport, panel.context, owner.signal);
      if (!owner.active) return;
      const outcome = options ? await submitPairing(panel.transport, command, options) : 'unconfirmed';
      if (owner.active) this.showOutcome(panel, outcome);
    },

    showOutcome(panel: Panel, outcome: Awaited<ReturnType<typeof submitPairing>>): void {
      if (outcome !== 'retry') delete panel.command;
      this.setData({ ...initial, stage: outcome });
    },

    closePairing(): void {
      const panel = panels.get(this);
      if (!panel) return;
      discardPanelInput(panel);
      this.setData({ ...initial, stage: 'closed' });
    },

    clear(): void {
      const panel = panels.get(this);
      if (panel) discardPanelInput(panel);
      panels.delete(this);
      this.setData({ ...initial });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
