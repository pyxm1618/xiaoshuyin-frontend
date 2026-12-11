import type { Transport } from '../../transport/index';
import type { CaseLocator } from '../family-entry/journey';
import { createKey } from '../action-feedback/command-key';
import { createPriorAssessmentScreen } from './screen';
import type { PriorAssessmentContext, PriorAssessmentView } from './screen';

const screens = new WeakMap<object, ReturnType<typeof createPriorAssessmentScreen>>();
Component({
  data: { view: { kind: 'hidden' } as PriorAssessmentView },
  methods: {
    configure(transport: Transport, context: PriorAssessmentContext, locator: CaseLocator): void {
      this.clear();
      const screen = createPriorAssessmentScreen(transport, context, locator, view => this.setData({ view }), createKey);
      screens.set(this, screen);
      screen.configure();
    },
    loadChoices(): void { void screens.get(this)?.loadChoices(); },
    chooseTarget(event: WechatMiniprogram.BaseEvent): void {
      const index: unknown = event.currentTarget.dataset.index;
      if (typeof index === 'number') void screens.get(this)?.choose(index);
    },
    confirmStart(): void { void screens.get(this)?.confirm(); },
    checkProgress(): void { this.triggerEvent('checkprogress'); },
    clear(): void {
      screens.get(this)?.clear();
      screens.delete(this);
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
