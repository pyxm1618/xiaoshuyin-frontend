import {beginGoalSourceRead,finishOriginalSourceRead,finishFirstSourceRead,finishNewSourceRead,reconcileObservationBinding,reconcileConfirmationBinding,withGoalCommandLocks,invalidateGoalContext,leaveSourceEditor,deferGoalDraft,holdRevisionDraft,restoreRevisionDraft,holdGoalDraft,restoreGoalDraft,applyAuthoredGoalEdit,attemptGoalAdoption,observationMethods,formSources,clearGoalSources,installSource,quoteChoices,visibleMeasureChoices as measureChoices,type V3PanelDraft,change, collectGoalDraft, controlChoices, openGoalFormDraft, changeIndependentProtection, changeActionRows, physicalValuesChanged, revisionChangesBaseline,unadopt,type GoalFormDraft} from './goal';
import type { Transport } from '../../transport/index';
import type { RequestOwner } from '../../transport/lifecycle';
import { createRequestOwner } from '../../transport/lifecycle';
import type { CaseLocator, PresentedUnderstanding } from '../family-entry/journey';
import { createOwnMessageDeletion } from '../parent-data-rights/own-message-deletion';
import type { OwnMessageDeletionView } from '../parent-data-rights/own-message-deletion';
import type { DraftFields, GoalView, UnderstandingGoalContext } from './goal';
import { confirmDisplayedGoal, readOriginalForCurrentGoal, readUnderstandingGoal, saveRevisedGoal } from './goal';
import { findGoalBaseline, firstDraftFieldsValid, recordGoalBaseline, saveFirstGoal,firstSourceProof,verifyFirstDraftRecovery } from './first-goal';
import type { BaselineReceipt, BaselineSubmission, FirstSaveSubmission, RecoveredBaseline, FirstDraft, FirstSourceProof } from './first-goal';

type Panel = { kind: 'hidden' | 'ready' | 'loading' | 'submitting' | 'formulation-only' | 'session-unavailable' } | GoalView;
type FormulationPanel = {
  load(transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator, presented?: PresentedUnderstanding): Promise<void>;
  loadRecheck?(transport:Transport,context:UnderstandingGoalContext,locator:CaseLocator):Promise<void>;
  clear(): void;
};
type Snapshot = Awaited<ReturnType<typeof readUnderstandingGoal>>;
type Binding = {
  transport: Transport;
  context: UnderstandingGoalContext;
  locator: CaseLocator;
  confirmedReturn?: CaseLocator;
  openedFromUnderstanding?: boolean;
  chapterEpoch?: number;
  owner?: RequestOwner;
  snapshot?: Snapshot;
  reviewing?: boolean;
  revisionRetry?: import('./goal').RevisionRetry;
  revisionRecovery?:import('./goal').RevisionDraftRecovery<DraftPanel>;
  firstRecovery?:import('./goal').GoalDraftRecovery<DraftPanel,FirstDraft>&{source?:FirstSourceProof;baselineInput?:string};
  pendingObservation?:import('./goal').ObservationCommand;
  activeObservation?:{owner:RequestOwner;dispatched:boolean};
  confirmRetry?: {caseVersion:number;goalId:string;goalVersion:number;key:string};
  submitting?: boolean;
  baseline?: BaselineReceipt;
  recoveredCandidate?: RecoveredBaseline;
  lookupOwner?: RequestOwner;
  coldFirstSave?: { owner: RequestOwner; dispatched: boolean };
  pendingBaseline?: BaselineSubmission;
  pendingFirstSave?: FirstSaveSubmission;
  baselineDeletion: ReturnType<typeof createOwnMessageDeletion>;
};
const bindings = new WeakMap<object, Binding>();

type DraftPanel = V3PanelDraft & { original?:import('./goal').OriginalBaseline | null; acceptedOriginal?:boolean; choices:typeof controlChoices;quoteChoices:typeof quoteChoices;measureChoices:typeof measureChoices; stage: 'editing' | 'considering' | 'deferred'; revision:boolean; };
type BaselineView = { content: string; status: 'editing' | 'recording' | 'recorded' | 'unknown' | 'unverified'; recordedAt?: string; recovered?: true; recovery?: RecoveryView; deletion?: OwnMessageDeletionView };
const emptyBaseline: BaselineView = { content: '', status: 'editing' };
type RecoveryView = { kind: 'checking' | 'unavailable' | 'failed' }
  | { kind: 'available'; content: string; recordedAt: string; formulationVersion: number };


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
  data: { revisionRetry:false,view: { kind: 'hidden' } as Panel, reviewing: false, notice: '', draft: null as DraftPanel | null,
    baseline: emptyBaseline, firstSavePending: false, working: false },
  methods: {
    ...observationMethods(host=>bindings.get(host),createConfirmationKey),
    configure(transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator): void {
      this.clear();
      const binding: Binding = {
        transport, context, locator,
        baselineDeletion: createOwnMessageDeletion(transport, context, deletion => {
          if (bindings.get(this) !== binding) return;
          const { deletion: previous, ...baseline } = this.data.baseline;
          if (deletion || previous) this.setData({ baseline: deletion ? { ...baseline, deletion } : baseline });
        }, createConfirmationKey, () => {
          if (bindings.get(this) !== binding) return;
          this.clear();
          this.setData({ view: { kind: 'session-unavailable' } });
        }),
      };
      bindings.set(this, binding);
      this.setData({ view: { kind: 'ready' } });
    },
    async loadRecheckUnderstanding():Promise<void> {
      const binding=bindings.get(this);if(!binding||binding.submitting)return;
      this.leaveGoalChapter();const epoch=binding.chapterEpoch;
      await new Promise<void>(done=>this.setData({view:{kind:'formulation-only'}},done));
      if(bindings.get(this)!==binding||binding.chapterEpoch!==epoch||this.data.view.kind!=='formulation-only')return;
      await this.formulationPanel()?.loadRecheck?.(binding.transport,binding.context,binding.locator);
    },
    async loadPresentedUnderstanding(presented: PresentedUnderstanding): Promise<void> {
      const binding = bindings.get(this);
      if (!binding) return;
      if(binding.revisionRecovery||binding.firstRecovery||formSources.has(this)||this.data.draft?.original||this.data.draft?.sourceUI)this.leaveGoalChapter();
      const epoch=binding.chapterEpoch;
      await new Promise<void>(rendered => this.setData({ view: { kind: 'formulation-only' } }, rendered));
      if (bindings.get(this) !== binding||binding.chapterEpoch!==epoch) return;
      await this.formulationPanel()?.load(binding.transport, binding.context, binding.locator, presented);
    },
    async loadGoal(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      void this.formulationPanel()?.load(binding.transport, binding.context, binding.locator);
      binding.openedFromUnderstanding = false;
      await this.refreshGoal();
    },
    async loadGoalOnly(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.submitting || binding.openedFromUnderstanding) return;
      binding.openedFromUnderstanding = true;
      await this.refreshGoal();
    },
    async refreshGoal(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.submitting || binding.pendingBaseline || binding.pendingFirstSave) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;const chapter=binding.chapterEpoch;
      if(binding.revisionRecovery&&this.data.draft)binding.revisionRecovery={...holdRevisionDraft(this,binding.revisionRecovery.basis,this.data.draft),operation:binding.revisionRecovery.operation};
      if(binding.firstRecovery&&this.data.draft&&binding.firstRecovery.operation==='observation'){
        const first=binding.firstRecovery;
        binding.firstRecovery={...first,...holdGoalDraft(this,first.basis,this.data.draft),baselineInput:this.data.baseline.content};
      }
      delete binding.snapshot;
      binding.reviewing = false;
      delete binding.baseline;
      delete binding.recoveredCandidate;
      delete binding.pendingBaseline;
      delete binding.pendingFirstSave;
      binding.baselineDeletion.clear();
      this.setData({ view: { kind: 'loading' }, reviewing: false, notice: '', draft: null,
        baseline: emptyBaseline, firstSavePending: false });
      let snapshot = await readUnderstandingGoal(binding.transport, binding.context, binding.locator, owner.signal, true);
      if (!owner.active||bindings.get(this)!==binding||binding.chapterEpoch!==chapter) return;
      let recoveredFirst:{draft?:DraftPanel;notice?:string;baseline?:BaselineView}={};
      const first=binding.firstRecovery;
      if(first){
        const checked=await verifyFirstDraftRecovery(binding.transport,binding.context,binding.locator,first.basis,first.source,owner.signal,snapshot);
        if(!owner.active||bindings.get(this)!==binding||binding.chapterEpoch!==chapter||binding.firstRecovery!==first)return;
        snapshot=checked.snapshot;
        if(checked.sessionExpired){
          this.clear();this.setData({view:{kind:'session-unavailable'},notice:'当前会话已失效，请重新登录。'});return;
        }
        const {keep,...result}=restoreGoalDraft(first,snapshot,checked.exact);
        if(!keep)delete binding.firstRecovery;
        recoveredFirst={...result,...(result.draft&&first.operation==='observation'?{baseline:{status:'editing' as const,content:first.baselineInput??''}}:{})};
      }
      clearGoalSources(this);
      reconcileObservationBinding(binding,snapshot);reconcileConfirmationBinding(binding,snapshot);
      binding.snapshot = snapshot;
      const recovered=binding.revisionRetry?{}:restoreRevisionDraft(binding,snapshot);
      this.setData({ view:withGoalCommandLocks(snapshot,binding),...recovered,...recoveredFirst });
    },
    openDraft(): void {
      const binding = bindings.get(this);
      const offer = binding?.snapshot?.draft;
      if(binding?.revisionRetry||binding?.confirmRetry)return;
      if (!offer || binding?.submitting || binding?.pendingFirstSave) return;
      const pending = this.data.draft;
      const revision = offer.kind === 'revision';
      const form=openGoalFormDraft(offer.kind==='revision'?offer.source:undefined);
      if (binding) binding.reviewing = false;
      this.setData({ draft: pending ? { ...pending, stage: 'editing',observationPending:!!binding?.pendingObservation } : { stage: 'editing',observationPending:!!binding?.pendingObservation, revision, choices:controlChoices, quoteChoices,measureChoices, ...form },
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
      const fields = collectGoalDraft(draft.fields,draft.answers,draft.conditionRows,draft.actionRows);
      if (!fields) {
        this.setData({ notice: '请核对草案的必要原字段；已填写的目标说明不会被丢弃。' });
        return;
      }
      if (!draft.revision && !firstDraftFieldsValid(fields)) {
        this.setData({ notice: '请缩短过长的填写项。希望的变化及观察方式各最多 4000 字符，其他各项最多 2000 字符。' });
        return;
      }
      this.setData({ draft: { ...draft, stage: 'considering' }, notice: '' });
    },
    deferDraft(): void {
      const { draft } = this.data;
      const binding = bindings.get(this);
      if (draft && !binding?.submitting && !binding?.pendingFirstSave) {
        const clean=deferGoalDraft(this,draft);this.dismissRecoveredBaseline();
        this.setData({ draft: clean, notice: '' });
      }
    },
    discardDraft(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting || binding.pendingObservation || binding.pendingBaseline || binding.pendingFirstSave) return;
      delete binding.revisionRecovery;delete binding.firstRecovery;
      const recorded = binding.baseline?.origin === 'recorded';
      delete binding.baseline;
      delete binding.recoveredCandidate;
      binding.baselineDeletion.clear();clearGoalSources(this);
      this.setData({ draft: null, baseline: emptyBaseline,
        notice: recorded ? '目标草稿已放弃。你先前描述的情况已记录在原问题下。' : '' });
    },
    async reviewFirstRealitySource():Promise<void>{
      const binding=bindings.get(this),d=this.data.draft,source=binding?.baseline,basis=binding?.snapshot?.draft;
      if(!binding||!d||!source||basis?.kind!=='new'||!basis.saveOffered||binding.context.readOnly||binding.submitting||binding.pendingBaseline||binding.pendingFirstSave||d.sourceReading||d.stage==='deferred'||this.data.baseline.status!=='recorded')return;
      binding.owner?.cancel();binding.lookupOwner?.cancel();const owner=createRequestOwner();binding.lookupOwner=owner;binding.owner=owner;
      const pending=beginGoalSourceRead(this,d);this.setData({draft:pending.draft,notice:'正在核对这条本人记录。'});
      const receipt=await findGoalBaseline(binding.transport,binding.context,binding.locator,basis,owner.signal);
      if(!owner.active||bindings.get(this)!==binding||binding.baseline!==source||binding.snapshot?.draft!==basis)return;
      delete binding.lookupOwner;
      if(receipt.kind==='session'||receipt.kind==='denied'){
        this.clear();this.setData({view:{kind:receipt.kind==='session'?'session-unavailable':'unavailable'},notice:'当前不能查看本案。'});return;
      }
      const current=this.data.draft;
      if(!current||current.stage==='deferred'||formSources.get(this)!==pending.stamp)return;
      if(receipt.kind!=='available'||receipt.source.id!==source.id||receipt.source.content!==source.content||receipt.source.recordedAt!==source.recordedAt){
        const clean=finishNewSourceRead(this,pending.stamp,current);
        if(receipt.kind!=='failed'){
          delete binding.baseline;delete binding.recoveredCandidate;binding.baselineDeletion.clear();
          this.setData({baseline:emptyBaseline,draft:clean,notice:'本次无法核实这条本人观察，请重新查找。'});return;
        }
        this.setData({draft:clean,notice:'本次无法核实这条本人观察。'});return;
      }
      this.setData({draft:{...finishFirstSourceRead(this,pending.stamp,current,receipt.source),stage:'editing'},notice:'请选择要引用的真实原句；仅查看不会采用。'});
    },
    async lookupRecordedBaseline(): Promise<void> {
      const binding = bindings.get(this);
      const offer = binding?.snapshot?.draft;
      if (!binding || binding.context.readOnly || binding.submitting || binding.baseline || binding.pendingBaseline
        || binding.pendingFirstSave || offer?.kind !== 'new' || !offer.saveOffered
        || !this.data.draft || this.data.draft.stage === 'deferred') return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      binding.lookupOwner = owner;
      binding.submitting = true;
      delete binding.recoveredCandidate;
      this.setData({ baseline: { ...this.data.baseline, recovery: { kind: 'checking' } }, notice: '', working: true });
      const result = await findGoalBaseline(binding.transport, binding.context, binding.locator, offer, owner.signal);
      if (!owner.active || bindings.get(this) !== binding || binding.lookupOwner !== owner) return;
      delete binding.lookupOwner;
      binding.submitting = false;
      if (result.kind === 'session' || result.kind === 'denied') {
        this.clear();
        this.setData({ view: { kind: result.kind === 'session' ? 'session-unavailable' : 'unavailable' } });
        return;
      }
      if (result.kind === 'available') {
        binding.recoveredCandidate = result.source;
        this.setData({ working: false, baseline: { ...this.data.baseline, recovery: { kind: 'available', content: result.source.content,
          recordedAt: result.source.recordedAt, formulationVersion: result.source.basis.formulationVersion } } });
        return;
      }
      this.setData({ working: false, baseline: { ...this.data.baseline, recovery: { kind: result.kind } } });
    },
    adoptRecordedBaseline(): void {
      const binding = bindings.get(this);
      const source = binding?.recoveredCandidate;
      const draft = this.data.draft;
      if (!binding || !source || binding.submitting || binding.baseline || binding.pendingBaseline || binding.pendingFirstSave
        || !binding.owner?.active || this.data.baseline.recovery?.kind !== 'available' || !draft || draft.stage === 'deferred'
        || binding.context.readOnly || binding.snapshot?.draft !== source.basis) return;
      delete binding.recoveredCandidate;
      binding.baseline = source;
      binding.baselineDeletion.clear();
      this.setData({ baseline: { content: source.content, status: 'recorded',
        recordedAt: source.recordedAt, recovered: true },
        notice: '已选择原记录作为目标起点，目标还没有保存。' });
    },
    dismissRecoveredBaseline(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting || binding.pendingFirstSave) return;
      delete binding.recoveredCandidate;
      if (binding.baseline?.origin === 'recovered') {
        if(this.data.draft)this.setData({draft:leaveSourceEditor(this,this.data.draft)});else clearGoalSources(this);
        delete binding.baseline;
        this.setData({ baseline: emptyBaseline, notice: '' });
      }
      const { recovery, ...baseline } = this.data.baseline;
      if (recovery) this.setData({ baseline });
    },
    // The family host hides this chapter rather than detaching the component.
    // Leave only the new cold recovery state; never reset an unrelated warm
    // record, draft, or a command that may already have reached the server.
    leaveGoalChapter(): void {
      const binding = bindings.get(this);
      if (!binding) return;
      binding.chapterEpoch=(binding.chapterEpoch??0)+1;
      if(binding.activeObservation&&!binding.activeObservation.dispatched){
        binding.activeObservation.owner.cancel();delete binding.activeObservation;binding.submitting=false;
      }
      if(binding.revisionRecovery||binding.firstRecovery){delete binding.revisionRecovery;delete binding.firstRecovery;if(!binding.submitting)binding.owner?.cancel();this.setData({notice:''});}
      this.formulationPanel()?.clear();
      if(formSources.has(this)||this.data.draft?.original||this.data.draft?.sourceUI){
        if(!binding.submitting) binding.owner?.cancel();
        if(this.data.draft) this.setData({draft:leaveSourceEditor(this,this.data.draft),notice:''});else clearGoalSources(this);
      }
      const lookup = binding.lookupOwner;
      const cold = binding.baseline?.origin === 'recovered';
      const pending = binding.pendingFirstSave?.baseline.origin === 'recovered' ? binding.pendingFirstSave : undefined;
      const activeSave = binding.coldFirstSave;
      const { recovery, ...localBaseline } = this.data.baseline;
      if (!lookup && !binding.recoveredCandidate && !cold && !pending && !activeSave && !recovery) return;

      let cancelled = false;
      if (lookup) {
        lookup.cancel();
        delete binding.lookupOwner;
        if (binding.owner === lookup) {
          delete binding.owner;
          binding.submitting = false;
          cancelled = true;
        }
      }
      delete binding.recoveredCandidate;

      // An original SAVE POST may already have settled. Keep exactly that
      // request and key for a deliberate retry, but never re-render its old
      // recovered text. A fresh preflight that has not dispatched a POST
      // does not become an unknown command just because the chapter left.
      const keepSave = !!(pending?.request || activeSave?.dispatched);
      if (activeSave && !keepSave && binding.owner === activeSave.owner) {
        activeSave.owner.cancel();
        delete binding.owner;
        delete binding.coldFirstSave;
        binding.submitting = false;
        cancelled = true;
      }
      if (pending && !keepSave) delete binding.pendingFirstSave;
      if (cold) delete binding.baseline;

      if (cold || pending || activeSave) {
        this.setData({ baseline: keepSave ? { status: 'unverified', content: '' } : emptyBaseline,
          notice: '', ...(cancelled ? { working: false } : {}), ...(cancelled || (pending && !keepSave) ? { firstSavePending: false } : {}) });
      } else {
        this.setData({ baseline: localBaseline, ...(cancelled ? { working: false } : {}) });
      }
    },
    updateBaseline(event: WechatMiniprogram.CustomEvent): void {
      const value: unknown = event.detail?.value;
      if (!bindings.get(this)?.submitting && !bindings.get(this)?.recoveredCandidate && this.data.baseline.status === 'editing' && typeof value === 'string') {
        this.setData({ baseline: { content: value, status: 'editing' }, notice: '' });
      }
    },
    async submitBaseline(): Promise<void> {
      const binding = bindings.get(this);
      const offer = binding?.snapshot?.draft;
      const content = this.data.baseline.content;
      if (!binding || binding.submitting || binding.baseline || binding.recoveredCandidate || binding.pendingFirstSave || offer?.kind !== 'new'
        || !offer.saveOffered || !content.trim() || content.length > 8000 || this.data.draft?.stage !== 'considering') return;
      binding.submitting = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ baseline: { content, status: 'recording' }, working: true, notice: '' });

      const key = binding.pendingBaseline?.key ?? await createConfirmationKey();
      if (!owner.active) return;
      if (!key) {
        binding.submitting = false;
        this.setData({ baseline: { content, status: 'editing' }, working: false, notice: '暂时无法记录，请稍后再试。' });
        return;
      }
      const prior=binding.pendingBaseline;
      const submission = prior ?? { basis: offer, content, key };
      delete binding.firstRecovery;
      const outcome = await recordGoalBaseline(binding.transport, binding.context, binding.locator, submission, owner.signal,()=>{
        if(bindings.get(this)===binding)binding.pendingBaseline=submission;
      });
      if (!owner.active) return;
      binding.submitting = false;
      if (outcome.kind === 'recorded') {
        binding.baseline = outcome.receipt;
        delete binding.pendingBaseline;
        this.setData({ baseline: { content: outcome.receipt.content, status: 'recorded', recordedAt: outcome.receipt.recordedAt },
          working: false, notice: '已记录你描述的当前情况。目标还没有保存。' });
        binding.baselineDeletion.offer({ caseId: outcome.receipt.caseId, messageId: outcome.receipt.id });
        return;
      }
      if (outcome.kind === 'denied' || outcome.kind === 'session') {
        this.clear();
        this.setData({ view: { kind: outcome.kind === 'session' ? 'session-unavailable' : 'unavailable' }, notice: '暂时无法查看或记录这份情况。' });
        return;
      }
      if (outcome.kind === 'unknown' || (outcome.kind==='unsubmitted'&&prior)) {
        binding.pendingBaseline = prior??submission;
        this.setData({ baseline: { content: submission.content, status: 'unknown' }, working: false,
          notice: outcome.kind==='unsubmitted'?'本次没有再次发送；重试只核对同一次原记录提交。':'暂时无法核实是否记录。重试会核对同一次提交。' });
        return;
      }
      delete binding.pendingBaseline;
      if(outcome.kind==='unsubmitted'||outcome.kind==='rejected'){
        if(outcome.kind==='unsubmitted'&&this.data.draft){
          // Hold author fields and the independent, still-unrecorded note
          // if a voluntary reread is chosen before another explicit write.
          binding.firstRecovery={...holdGoalDraft(this,offer,this.data.draft),operation:'observation',baselineInput:content};
        }
        this.setData({baseline:{content,status:'editing'},working:false,notice:outcome.kind==='unsubmitted'
          ?'暂时不能核对当前记录条件；尚未发送这条观察。你可以更正或稍后再记录。'
          :'这条观察未记录。请核对或修改填写内容，再由你选择记录。'});return;
      }
      // A genuine version change cannot be retried using the old offer.
      delete binding.snapshot;
      this.setData({ baseline: { content:prior?'':content, status: 'editing' }, working: false,
        notice: prior?'当前问题或依据已变化。原记录提交结果仍无法核实，请重新读取。':'当前问题或依据已变化。请重新查看进展。' });
    },
    chooseBaselineDeletion(): void {
      if (this.data.draft?.stage === 'considering' && !this.data.working) bindings.get(this)?.baselineDeletion.choose();
    },
    cancelBaselineDeletion(): void {
      bindings.get(this)?.baselineDeletion.cancel();
    },
    async submitBaselineDeletion(): Promise<void> {
      if (this.data.draft?.stage === 'considering' && !this.data.working) await bindings.get(this)?.baselineDeletion.submit();
    },
    async submitFirstGoal(): Promise<void> {
      const binding = bindings.get(this);
      const { draft } = this.data;
      const baseline = binding?.baseline ?? binding?.pendingFirstSave?.baseline;
      if (!binding || !baseline || binding.submitting || draft?.sourceReading || draft?.stage !== 'considering') return;
      const fields = binding.pendingFirstSave?.fields??collectGoalDraft(draft.fields,draft.answers,draft.conditionRows,draft.actionRows);
      if (!fields) return;
      binding.submitting = true;
      binding.baselineDeletion.clear();
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;const chapter=binding.chapterEpoch;
      this.setData({ working: true, notice: '' });
      const coldSave = baseline.origin === 'recovered'
        ? { owner, dispatched: !!binding.pendingFirstSave?.request } : undefined;
      if (coldSave) binding.coldFirstSave = coldSave;
      const key = binding.pendingFirstSave?.key ?? await createConfirmationKey();
      if (!owner.active) return;
      if (!key) {
        delete binding.coldFirstSave;
        binding.submitting = false;
        this.setData({ working: false, notice: '暂时无法保存，请稍后再试。' });
        return;
      }
      const submission = binding.pendingFirstSave ?? { baseline, fields, key };
      const outcome = await saveFirstGoal(binding.transport, binding.context, binding.locator, submission, owner.signal,
        coldSave ? () => { coldSave.dispatched = true; } : undefined);
      if (!owner.active) return;
      delete binding.coldFirstSave;
      binding.submitting = false;
      if (outcome.sessionExpired) {
        this.clear();
        this.setData({ view: { kind: 'session-unavailable' }, notice: outcome.notice });
        return;
      }
      if(outcome.temporaryPreflight){
        if(binding.chapterEpoch===chapter)binding.firstRecovery={...holdGoalDraft(this,baseline.basis,draft),source:firstSourceProof(baseline),
          ...(outcome.definiteRefusal?{operation:'save-refused' as const}:{})};
        clearGoalSources(this);binding.snapshot=outcome.snapshot;
        delete binding.pendingFirstSave;delete binding.baseline;delete binding.recoveredCandidate;
        this.setData({view:outcome.snapshot.view,draft:null,baseline:emptyBaseline,firstSavePending:false,working:false,notice:outcome.notice});return;
      }
      delete binding.firstRecovery;
      if(outcome.localDraftUnsubmitted){
        const clean=holdGoalDraft(this,baseline.basis,draft).draft;
        binding.snapshot=outcome.snapshot;delete binding.pendingFirstSave;delete binding.baseline;delete binding.recoveredCandidate;
        this.setData({view:outcome.snapshot.view,draft:{...clean,stage:'editing'},baseline:emptyBaseline,firstSavePending:false,working:false,notice:outcome.notice});return;
      }
      if (outcome.retry) {
        binding.pendingFirstSave = outcome.retry;
        if (outcome.hideBaseline) {
          delete binding.baseline;
          delete binding.recoveredCandidate;
          const concealed=holdGoalDraft(this,baseline.basis,draft).draft;
          this.setData({ baseline: { status: 'unverified', content: '' },draft:{...concealed,stage:'considering'} });
        }
        this.setData({ firstSavePending: true, working: false, notice: outcome.notice });
        return;
      }
      if(outcome.snapshot.view.kind==='unavailable'){this.clear();this.setData({view:outcome.snapshot.view,notice:outcome.notice});return;}
      clearGoalSources(this);
      binding.snapshot = outcome.snapshot;
      delete binding.pendingFirstSave;
      delete binding.baseline;
      delete binding.recoveredCandidate;
      this.setData({ view: outcome.snapshot.view, draft: null, baseline: emptyBaseline,
        firstSavePending: false, working: false, notice: outcome.notice });
    },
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
      binding.owner = owner;const chapter=binding.chapterEpoch;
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
          if(author&&binding.chapterEpoch===chapter)binding.revisionRecovery={...holdRevisionDraft(this,basis,author),...(result.definiteRefusal?{operation:'save-refused' as const}:{})};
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
        if(author&&binding.chapterEpoch===chapter)binding.revisionRecovery=holdRevisionDraft(this,basis,author);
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
      if ('confirmedCaseVersion' in result) {
        binding.confirmedReturn = { caseId: binding.locator.caseId, version: result.confirmedCaseVersion };
      }
      this.setData({ view:withGoalCommandLocks(result,binding), notice:result.notice });
    },
    takeConfirmedReturn(): CaseLocator | undefined {
      const binding = bindings.get(this);
      if (!binding) return;
      const target = binding.confirmedReturn;
      delete binding.confirmedReturn;
      return target;
    },
    formulationPanel(): FormulationPanel | undefined {
      const component: unknown = this.selectComponent?.('#formulation-panel');
      return component && typeof component === 'object' && 'load' in component && 'clear' in component
        && typeof component.load === 'function' && typeof component.clear === 'function'
        ? component as FormulationPanel : undefined;
    },
    clear(): void {
      clearGoalSources(this);
      this.formulationPanel()?.clear();
      const binding = bindings.get(this);
      bindings.delete(this);
      binding?.owner?.cancel();
      binding?.baselineDeletion.clear();
      this.setData({ revisionRetry:false,view: { kind: 'hidden' }, reviewing: false, notice: '', draft: null, baseline: emptyBaseline,
        firstSavePending: false, working: false });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
