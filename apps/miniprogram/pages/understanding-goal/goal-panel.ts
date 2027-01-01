import {beginGoalSourceRead,finishOriginalSourceRead,reconcileObservationBinding,reconcileConfirmationBinding,withGoalCommandLocks,invalidateGoalContext,leaveSourceEditor,deferGoalDraft,holdRevisionDraft,restoreRevisionDraft,applyAuthoredGoalEdit,attemptGoalAdoption,observationMethods,formSources,clearGoalSources,installSource,quoteChoices,visibleMeasureChoices as measureChoices,type V3PanelDraft,change, collectGoalDraft, controlChoices, openGoalFormDraft, changeIndependentProtection, changeActionRows, physicalValuesChanged, revisionChangesBaseline,unadopt,type GoalFormDraft} from './goal';
import type { Transport } from '../../transport/index';
import type { RequestOwner } from '../../transport/lifecycle';
import { createRequestOwner } from '../../transport/lifecycle';
import type { CaseLocator } from '../family-entry/journey';
import type { DraftFields, GoalView, UnderstandingGoalContext } from './goal';
import { confirmDisplayedGoal, readOriginalForCurrentGoal, readUnderstandingGoal, saveRevisedGoal } from './goal';

type Panel = { kind: 'hidden' | 'ready' | 'loading' | 'submitting' } | GoalView;
type Snapshot = Awaited<ReturnType<typeof readUnderstandingGoal>>;
type Binding = {
  transport: Transport;
  context: UnderstandingGoalContext;
  locator: CaseLocator;
  owner?: RequestOwner;
  snapshot?: Snapshot;
  reviewing?: boolean;
  revisionRetry?: import('./goal').RevisionRetry;
  revisionRecovery?:import('./goal').RevisionDraftRecovery<DraftPanel>;
  pendingObservation?:import('./goal').ObservationCommand;
  activeObservation?:{owner:RequestOwner;dispatched:boolean};
  confirmRetry?: {caseVersion:number;goalId:string;goalVersion:number;key:string};
  submitting?: boolean;
};
const bindings = new WeakMap<object, Binding>();

type DraftPanel = V3PanelDraft & { original?:import('./goal').OriginalBaseline | null; acceptedOriginal?:boolean; choices:typeof controlChoices;quoteChoices:typeof quoteChoices;measureChoices:typeof measureChoices; stage: 'editing' | 'considering' | 'deferred'; };

function createConfirmationKey(): Promise<string | undefined> {
  if (typeof wx.getRandomValues !== 'function') return Promise.resolve(undefined);
  return new Promise(resolve => {
    wx.getRandomValues({
      length: 16,
      success({ randomValues }) {
        resolve(Array.from(new Uint8Array(randomValues), byte => byte.toString(16).padStart(2, '0')).join(''));
      },
      fail() { resolve(undefined); },
    });
  });
}

Component({
  data: { revisionRetry:false,view: { kind: 'hidden' } as Panel, reviewing: false, notice: '', draft: null as DraftPanel | null },
  methods: {
    ...observationMethods(host=>bindings.get(host),createConfirmationKey),
    configure(transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator): void {
      this.clear();
      bindings.set(this, { transport, context, locator });
      this.setData({ view: { kind: 'ready' } });
    },
    async loadGoal(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      if(binding.revisionRecovery&&this.data.draft)binding.revisionRecovery={...holdRevisionDraft(this,binding.revisionRecovery.basis,this.data.draft),operation:binding.revisionRecovery.operation};
      delete binding.snapshot;
      binding.reviewing = false;
      this.setData({ view: { kind: 'loading' }, reviewing: false, notice: '', draft: null });
      const snapshot = await readUnderstandingGoal(binding.transport, binding.context, binding.locator, owner.signal);
      if (!owner.active) return;
      clearGoalSources(this);
      reconcileObservationBinding(binding,snapshot);reconcileConfirmationBinding(binding,snapshot);
      binding.snapshot = snapshot;
      const recovered=binding.revisionRetry?{}:restoreRevisionDraft(binding,snapshot);
      this.setData({ view:withGoalCommandLocks(snapshot,binding),...recovered });
    },
    openDraft(): void {
      const binding = bindings.get(this);
      const offer = binding?.snapshot?.draft;
      if(binding?.revisionRetry||binding?.confirmRetry)return;
      if (offer?.kind !== 'revision' || binding?.submitting) return;
      const pending = this.data.draft;
      const form=openGoalFormDraft(offer.source);
      if (binding) binding.reviewing = false;
      this.setData({ draft: pending ? { ...pending, stage: 'editing',observationPending:!!binding?.pendingObservation } : { stage: 'editing',observationPending:!!binding?.pendingObservation, choices:controlChoices, quoteChoices,measureChoices, ...form },
        reviewing: false, notice: '' });
    },
    async reviewOriginalBaseline():Promise<void> {
      const binding=bindings.get(this), draft=this.data.draft, basis=binding?.snapshot?.draft;
      if(!binding||binding.submitting||binding.pendingObservation||!draft||draft.stage!=='editing'||basis?.kind!=='revision')return;
      binding.owner?.cancel();const owner=createRequestOwner();binding.owner=owner;
      const pending=beginGoalSourceRead(this,draft);this.setData({draft:pending.draft,notice:'正在核对本人原记录。'});
      let lost=false;const source=await readOriginalForCurrentGoal(binding.transport,binding.context,binding.locator,basis,owner.signal,()=>{lost=true;});
      if(!owner.active||bindings.get(this)!==binding||binding.snapshot?.draft!==basis)return;
      if(lost){invalidateGoalContext(this,binding);return;}
      const current=this.data.draft;
      if(current?.stage!=='editing'||formSources.get(this)!==pending.stamp)return;
      this.setData({draft:finishOriginalSourceRead(this,pending.stamp,current,source),notice:source?'':'当前无法核实本人这条原记录。'});
    },
    acceptOriginalBaseline():void {
      const draft=this.data.draft;
      if(draft?.stage==='editing' && !draft.sourceReading && !bindings.get(this)?.submitting && !bindings.get(this)?.pendingObservation && draft.original){
        const same=draft.sourceUI?.kind==='ORIGINAL'&&formSources.get(this)?.source?.id===draft.original.messageId;
        const sourceUI=same?draft.sourceUI??null:installSource(this,{id:draft.original.messageId,content:draft.original.content,recordedAt:draft.original.recordedAt},'ORIGINAL');
        this.setData({draft:{...draft,acceptedOriginal:true,sourceUI}});
      }
    },
    clarifyGoal(event: WechatMiniprogram.CustomEvent): void {
      const draft=this.data.draft; if (!draft || draft.stage!=='editing' || bindings.get(this)?.submitting) return;
      const {field,key}=event.currentTarget.dataset;
      if(field==='adopt'){
        if(draft.sourceReading)return;
        this.setData(attemptGoalAdoption(this,draft));return;
      }
      const answers=change(draft.answers,field,key,String(event.detail?.value??''),draft.conditionRows);
      if(answers===draft.answers)return;
      this.setData({draft:applyAuthoredGoalEdit(this,{...draft,acceptedOriginal:false,answers},field),notice:''});
    },
    updateDraft(event: WechatMiniprogram.CustomEvent): void {
      const { draft } = this.data;
      const value: unknown = event.detail?.value;
      const index: unknown = event.currentTarget.dataset.index;
      if (bindings.get(this)?.submitting || draft?.stage !== 'editing' || typeof value !== 'string' || typeof index !== 'number'
        || !draft.fields[index] || draft.fields[index].locked) return;
      if(draft.fields[index].key==='protectiveConditions'||draft.fields[index].key==='parentActions'||value===draft.fields[index].value)return;
      const field=draft.fields[index].key;const a=unadopt(draft.answers);
      const prov=field==='observationMethod'||field==='observationWindow'||field==='reviewPoint'?{[field]:{kind:'THIS_SAVE' as const}}:{};
      this.setData({draft:applyAuthoredGoalEdit(this,{...draft,acceptedOriginal:false,answers:{...a,realityChange:{...a.realityChange,provenance:{...a.realityChange?.provenance,...prov}}},
        fields:draft.fields.map((f,pos)=>pos===index?{...f,value}:f)},field),notice:''});
    },
    addProtectionRow():void {this.editProtectionRow('add');},
    updateProtectionRow(event:WechatMiniprogram.CustomEvent):void {
      this.editProtectionRow('edit',event.currentTarget.dataset.id,event.detail?.value);
    },
    removeProtectionRow(event:WechatMiniprogram.CustomEvent):void {
      this.editProtectionRow('remove',event.currentTarget.dataset.id);
    },
    editProtectionRow(mode:'add'|'edit'|'remove',rowId?:number,value?:string):void {
      const draft=this.data.draft;
      if(!draft||draft.stage!=='editing'||bindings.get(this)?.submitting)return;
      const state={answers:draft.answers,conditionRows:draft.conditionRows};
      const next=changeIndependentProtection(state,mode,rowId,value);
      if(next===state)return;
      const updated={...draft,...next,...(next.answers!==state.answers?{acceptedOriginal:false}:{}),
        fields:draft.fields.map(f=>f.key==='protectiveConditions'?{...f,value:next.conditionRows.map(row=>row.value).join('\n')}:f)};
      this.setData({draft:next.answers!==state.answers?applyAuthoredGoalEdit(this,updated):updated,notice:''});
    },
    addActionRow():void {this.editActionRow('add');},
    updateActionRow(event:WechatMiniprogram.CustomEvent):void {this.editActionRow('edit',event.currentTarget.dataset.id,event.detail?.value);},
    removeActionRow(event:WechatMiniprogram.CustomEvent):void {this.editActionRow('remove',event.currentTarget.dataset.id);},
    editActionRow(mode:'add'|'edit'|'remove',rowId?:number,value?:string):void {
      const draft=this.data.draft;
      if(!draft||draft.stage!=='editing'||bindings.get(this)?.submitting)return;
      const rows=changeActionRows(draft.actionRows,mode,rowId,value);
      if(rows===draft.actionRows)return;
      const actualChange=physicalValuesChanged(draft.actionRows,rows);
      const before=draft.actionRows.find(r=>r.value.trim()),after=rows.find(r=>r.value.trim()),firstChanged=before?.id!==after?.id||before?.value!==after?.value;
      const updated={...draft,actionRows:rows,...(actualChange?{answers:{...unadopt(draft.answers),...(firstChanged?{realityChange:{...draft.answers.realityChange,provenance:{...draft.answers.realityChange?.provenance,parentAction:{kind:'THIS_SAVE' as const}}}}:{})},acceptedOriginal:false}:{}),
        fields:draft.fields.map(f=>f.key==='parentActions'?{...f,value:rows.map(row=>row.value).join('\n')}:f)};
      this.setData({draft:actualChange?applyAuthoredGoalEdit(this,updated,firstChanged?'parentAction':undefined,rowId):updated,notice:''});
    },
    considerDraft(): void {
      const { draft } = this.data;
      if (bindings.get(this)?.submitting || bindings.get(this)?.pendingObservation || draft?.sourceReading || draft?.stage !== 'editing') return;
      if (!collectGoalDraft(draft.fields,draft.answers,draft.conditionRows,draft.actionRows)) {
        this.setData({ notice: '请核对草案的必要原字段；已填写的目标说明不会被丢弃。' });
        return;
      }
      this.setData({ draft: { ...draft, stage: 'considering' }, notice: '' });
    },
    deferDraft(): void {
      const { draft } = this.data;
      if (draft&&!bindings.get(this)?.submitting) this.setData({ draft: deferGoalDraft(this,draft), notice: '' });
    },
    discardDraft(): void { const binding=bindings.get(this);if(binding?.submitting||binding?.pendingObservation)return;if(binding)delete binding.revisionRecovery;clearGoalSources(this);this.setData({ draft: null, notice: '' }); },
    async saveDraftRevision(): Promise<void> {
      const binding = bindings.get(this);
      const previous = binding?.snapshot;
      const { draft } = this.data;
      const retry=binding?.revisionRetry; const basis = retry?.basis??previous?.draft;
      if (!binding || binding.submitting || binding.pendingObservation || draft?.sourceReading || !previous || basis?.kind !== 'revision' || (!retry&&draft?.stage !== 'considering')) return;
      const fields = retry?.fields??(draft&&collectGoalDraft(draft.fields,draft.answers,draft.conditionRows,draft.actionRows));
      if (!fields) return;
      if(!retry&&draft&&revisionChangesBaseline(basis.source,fields)&&!formSources.get(this)?.selection&&(!draft.acceptedOriginal||!draft.original)){
        this.setData({draft:{...draft,stage:'editing'},notice:'请先核对本人原记录；所填内容仍在本页，尚未保存。'});return;
      }
      binding.submitting = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'submitting' }, notice: '', draft: null });
      const key = retry?.key??await createConfirmationKey();
      if (!owner.active) return;
      if (!key) {
        binding.submitting = false;
        this.setData({ view: previous.view, draft, notice: '暂时无法保存，请重试。' });
        return;
      }
      const command=retry??{basis,fields,key,original:draft?.acceptedOriginal?draft.original??undefined:undefined,selection:formSources.get(this)?.selection};
      const result = await saveRevisedGoal(binding.transport, binding.context, binding.locator, basis, fields, key, owner.signal,command.original,command.selection,command.request);
      if (!owner.active) return;
      binding.submitting = false;
      if(result.view.kind==='unavailable'){invalidateGoalContext(this,binding,result.notice);return;}
      binding.snapshot = result;
      const author=draft??binding.revisionRecovery?.draft;
      if(result.temporaryPreflight){
        // Unknown earlier dispatch stays immutable unless this result is a
        // definite service refusal, in which case restore only author input.
        if(retry&&!result.definiteRefusal)binding.revisionRetry=retry;
        else {
          delete binding.revisionRetry;
          if(author)binding.revisionRecovery={...holdRevisionDraft(this,basis,author),...(result.definiteRefusal?{operation:'save-refused' as const}:{})};
        }
        clearGoalSources(this);
        this.setData({view:result.view,draft:null,revisionRetry:!!binding.revisionRetry,notice:retry&&!result.definiteRefusal?'暂时无法重新核实先前的提交；这次没有再次发送，请核对原提交。':result.notice});return;
      }
      let retained:DraftPanel|undefined;
      if(result.localDraftUnsubmitted&&author){
        const clean=leaveSourceEditor(this,author,'warm');
        retained={...clean,stage:'editing',...(result.definiteRefusal?{answers:unadopt(clean.answers)}:{})};
      }
      if(result.retryRevision){
        binding.revisionRetry={...command,...(result.retryRequest?{request:result.retryRequest}:{})};
        if(author)binding.revisionRecovery=holdRevisionDraft(this,basis,author);
      }else{delete binding.revisionRetry;delete binding.revisionRecovery;}
      clearGoalSources(this);
      this.setData({view:result.view.kind==='available'&&result.retryRevision?{...result.view,canConfirm:false}:result.view,
        notice:result.notice,revisionRetry:!!result.retryRevision,...(retained?{draft:retained}:{})});
    },
    reviewConfirmation(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting || binding.pendingObservation || binding.revisionRetry || this.data.draft || !binding.snapshot?.confirmation) return;
      binding.reviewing = true;
      this.setData({ reviewing: true, notice: '' });
    },
    deferConfirmation(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      binding.reviewing = false;
      this.setData({ reviewing: false });
    },
    async submitConfirmation(): Promise<void> {
      const binding = bindings.get(this);
      const snapshot = binding?.snapshot;
      if (!binding || !snapshot?.confirmation || !binding.reviewing || binding.submitting || binding.pendingObservation || binding.revisionRetry || this.data.draft) return;
      binding.submitting = true;
      binding.reviewing = false;
      delete binding.snapshot;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'submitting' }, reviewing: false, notice: '' });

      const old=binding.confirmRetry,c=snapshot.confirmation;
      const pending=!!old&&old.caseVersion===c.caseVersion&&old.goalId===c.goalId&&old.goalVersion===c.goalVersion;
      const key=pending?old!.key:await createConfirmationKey();
      if (!owner.active) return;
      const result = key
        ? await confirmDisplayedGoal(binding.transport, binding.context, binding.locator, snapshot.confirmation, key, owner.signal,pending)
        : { ...snapshot, notice: '暂时无法提交确认，请稍后再试。' };
      if (!owner.active) return;
      binding.submitting = false;
      if(result.view.kind==='unavailable'){invalidateGoalContext(this,binding,result.notice);return;}
      binding.snapshot = result;
      if(key&&'retryConfirmation'in result&&result.retryConfirmation)binding.confirmRetry={...c,key};else delete binding.confirmRetry;
      clearGoalSources(this);
      this.setData({ view:withGoalCommandLocks(result,binding), notice:result.notice });
    },
    clear(): void {
      clearGoalSources(this);
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ revisionRetry:false,view: { kind: 'hidden' }, reviewing: false, notice: '', draft: null });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
