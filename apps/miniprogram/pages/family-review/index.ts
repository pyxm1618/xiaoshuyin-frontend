import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { CaseLocator } from '../family-entry/journey';
import { readReviewSource, reviewSubjectLabel, sameEntry, submitReview } from './reader';
import { createKey } from '../action-feedback/command-key';
import type { FamilyReviewContext, ReviewHistory, ReviewPath, ReviewEntry } from './reader';

type Questions = ReviewEntry['fields'][number] & { value:string };
type Form = {state:'editing'; formId:number; subjectLabel:string; fields:Questions[]; canSubmit:boolean} |
  {state:'unavailable'|'changed'|'submitting'|'unconfirmed'|'confirmed'|'read-only'};
type View = ({ kind:'hidden'|'ready'|'loading' } | ReviewHistory) & {form?:Form};
let nextFormId = 0;
type Draft = {id:number; entry:ReviewEntry; answers:Map<string,string>};

function formFor(draft:Draft):Form {
  const fields = draft.entry.fields.map(f => ({...f,value:draft.answers.get(f.key) ?? ''}));
  return {state:'editing',formId:draft.id,subjectLabel:reviewSubjectLabel(draft.entry),fields,canSubmit:fields.every(f => !f.required || (f.kind === 'TEXT' ? !/^[\s\p{White_Space}]*$/u.test(f.value) : draft.answers.has(f.key)))};
}
type Binding = { transport: Transport; context: FamilyReviewContext; locator: CaseLocator; owner?: RequestOwner; draft?: Draft };

const bindings = new WeakMap<object, Binding>();

Component({
  properties: { canReturnToContract: Boolean },
  data: { path: '' as ReviewPath | '', view: { kind: 'hidden' } as View },

  methods: {
    configure(transport: Transport, context: FamilyReviewContext, locator: CaseLocator): void {
      this.clear();
      if (context.readOnly && context.familyReviewRead !== true) return;
      bindings.set(this, { transport, context, locator });
      this.setData({ view: { kind: 'ready' } });
    },

    async loadHistory(path: ReviewPath): Promise<void> {
      const binding = bindings.get(this);
      if (!binding) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      delete binding.draft;
      this.setData({ path, view: { kind: 'loading' } });
      const { history, entry } = await readReviewSource(binding.transport, binding.context, binding.locator, path, owner.signal);
      if (!owner.active) return;
      if (entry) binding.draft = { id:++nextFormId, entry, answers:new Map() };
      this.setData({ view: { ...history, form: binding.draft ? formFor(binding.draft) :
        { state:binding.context.readOnly ? 'read-only' : 'unavailable' } } });
    },

    editAnswer(event: WechatMiniprogram.CustomEvent<{value:string}>): void {
      const draft = bindings.get(this)?.draft;
      if (!draft || this.data.view.form?.state !== 'editing' || event.currentTarget.dataset.formId !== draft.id) return;
      const {key,kind} = event.currentTarget.dataset;
      const field = draft.entry.fields.find(f => f.key === key && f.kind === kind);
      const value = event.detail.value;
      if (!field || typeof value !== 'string') return;
      if (field.kind === 'SINGLE_CHOICE' && !field.options.some(o => o.value === value)) return;
      if (field.kind === 'TEXT' && value.length > field.maxLength) return;
      if (value === '') draft.answers.delete(field.key);
      else draft.answers.set(field.key,value);
      this.setData({ view:{ ...this.data.view, form:formFor(draft) } });
    },

    async confirmReview(event: WechatMiniprogram.BaseEvent): Promise<void> {
      const binding = bindings.get(this), {path,view} = this.data;
      const original = binding?.draft, owner = binding?.owner;
      if (!binding || !original || !owner?.active || !path || view.form?.state !== 'editing' || !view.form.canSubmit
        || event.currentTarget.dataset.formId !== original.id) return;
      // Consume this gesture immediately; a late/double event must never replay the command.
      delete binding.draft;
      this.setData({view:{kind:'loading',form:{state:'submitting'}}});
      const key = await createKey();
      if (!owner.active) return;
      const before = await readReviewSource(binding.transport,binding.context,binding.locator,path,owner.signal);
      if (!owner.active) return;
      if (!key || !before.entry || !sameEntry(original.entry,before.entry)) {
        this.setData({view:{...before.history, form:{state:'changed'}}}); return;
      }
      const priorIds = new Set(before.history.kind === 'history' ? before.history.records.map(r=>r.id) : []);
      const receipt = await submitReview(binding.transport,binding.context,before.entry,
        Object.fromEntries(original.answers),key,owner.signal,priorIds);
      if (!owner.active) return;
      const after = await readReviewSource(binding.transport,binding.context,binding.locator,path,owner.signal,
        receipt ? {entry:before.entry,receipt} : undefined);
      if (owner.active) this.setData({view:{...after.history, form:{state:after.confirmed ? 'confirmed' : 'unconfirmed'}}});
    },

    selectPath(event: WechatMiniprogram.BaseEvent): void {
      const path: unknown = event.currentTarget.dataset.path;
      if (path === 'A5001' || path === 'A5002') void this.loadHistory(path);
    },

    returnToSubject(event: WechatMiniprogram.BaseEvent): void {
      const { path, view } = this.data;
      const binding = bindings.get(this);
      if (!binding || !path || view.kind === 'safety' || view.kind === 'loading' || view.kind === 'stale') return;
      if (path === 'A5001') {
        const id: unknown = event.currentTarget.dataset.id;
        const target = (view.kind === 'history' || view.kind === 'unreachable') ? view.targets?.find(item => item.id === id) : undefined;
        this.triggerEvent('returntoreviewsubject', target ? { path, target } : { path });
      } else {
        const contract = (view.kind === 'history' || view.kind === 'unreachable') ? view.contract : undefined;
        this.triggerEvent('returntoreviewsubject', contract ? { path, contract } : { path });
      }
      this.returnToReviewChoices();
    },

    returnToReviewChoices(): void {
      const binding = bindings.get(this);
      if (!binding) return;
      binding.owner?.cancel();
      delete binding.draft;
      this.setData({ path: '', view: { kind: 'ready' } });
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ path: '', view: { kind: 'hidden' } });
    },
  },

  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
