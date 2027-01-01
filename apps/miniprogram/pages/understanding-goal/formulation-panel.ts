import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { CaseLocator, PresentedUnderstanding } from '../family-entry/journey';
import { createKey } from '../action-feedback/command-key';
import type { UnderstandingGoalContext } from './goal';
import { readRecheckFormulation, submitRecheckFormulation, sameRecheckOffer, recordOwnFactorSource, recoverOwnFactorSource, adoptOwnFactor, recoverOwnFactorAdoption, correctDisplayedField, respondToDisplayedFormulation, readPanelFormulation } from './formulation';
import type { FormulationView, RecheckOffer, OwnFactorRecording, OwnFactorAdoption } from './formulation';

type Panel = FormulationView | { kind: 'hidden' | 'temporary' | 'loading' | 'submitting' };
type Binding = {
  transport: Transport; context: UnderstandingGoalContext; locator: CaseLocator;
  recheck?:true; offer?:RecheckOffer; pending?:{key:string;offer:RecheckOffer};
  owner: RequestOwner; presented: PresentedUnderstanding | undefined;
  factorRecording?:OwnFactorRecording; factorAdoption?:OwnFactorAdoption;
  snapshot?: Awaited<ReturnType<typeof readPanelFormulation>>['snapshot'];
};
const bindings = new WeakMap<object, Binding>();
type ExactBasis={id:string;version:number;caseVersion:number};
const pendingView=(view:FormulationView,pending:boolean):FormulationView=>
  pending&&view.kind==='recheck'?{...view,actionLabel:'核对同一次提交'}:view;
const sameResponseBasis=(a:ExactBasis,b:ExactBasis)=>a.id===b.id&&a.version===b.version&&a.caseVersion===b.caseVersion;

Component({
  data: { view: { kind: 'hidden' } as Panel, reviewing: '' as '' | 'confirm' | 'dispute' | 'correction' | 'factorRecord' | 'factorAdopt', note: '', notice: '', deferred: false,
    original: '', selectedExplanation: -1, sameSourcesRequired: false, sameSources: false, goalsReady: false, factorPending:false, factorAdoptionPending:false },

  methods: {
    async load(transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator, presented?: PresentedUnderstanding): Promise<void> {
      this.clear();
      const owner = createRequestOwner();
      const binding: Binding = { transport, context, locator, owner, presented };
      bindings.set(this, binding);
      await this.readPanel(false);
    },

    async loadRecheck(transport:Transport,context:UnderstandingGoalContext,locator:CaseLocator):Promise<void> {
      this.clear();
      const owner=createRequestOwner();
      bindings.set(this,{transport,context,locator,owner,presented:undefined,recheck:true});
      await this.readPanel(false);
    },
    async submitRecheck():Promise<void> {
      const b=bindings.get(this), offer=b?.offer;
      if(!b||!offer||!b.recheck||this.data.view.kind!=='recheck'||this.data.deferred)return;
      const previous=b.snapshot;
      delete b.offer; delete b.snapshot;
      this.setData({view:{kind:'submitting'},notice:'',goalsReady:false});
      const pending=b.pending&&sameRecheckOffer(b.pending.offer,offer)?b.pending:undefined;
      const key=pending?pending.key:await createKey();
      if(!b.owner.active||bindings.get(this)!==b)return;
      if(!key) {
        b.offer=offer;if(previous)b.snapshot=previous;
        this.setData({view:previous?.view??{kind:'unavailable'},notice:'暂时无法提交，请重试。'});return;
      }
      const result=await submitRecheckFormulation(b.transport,b.context,b.locator,pending?.offer??offer,key,b.owner.signal,!!pending);
      if(!b.owner.active||bindings.get(this)!==b)return;
      b.snapshot=result.snapshot;if(result.offer)b.offer=result.offer;else delete b.offer;
      if(result.pending)b.pending=pending??{key,offer};else delete b.pending;
      this.setData({view:result.temporary?{kind:'temporary'}:pendingView(result.snapshot.view,!!b.pending),notice:result.notice,goalsReady:result.alreadyConfirmed===true});
    },
    pauseRecheck():void {
      if(this.data.view.kind==='recheck'&&bindings.get(this)?.offer)this.setData({deferred:true});
    },
    async resumeRecheck():Promise<void> {
      const b=bindings.get(this);
      if(!b?.recheck||!this.data.deferred||!b.owner.active)return;
      this.setData({view:{kind:'hidden'},deferred:false,notice:''});
      await this.readPanel(false);
    },
    async retryRead(): Promise<void> {
      const b=bindings.get(this);
      if(b?.factorRecording&&this.data.view.kind==='temporary'){
        await this.recoverFactor(b);return;
      }
      await this.readPanel(true);
    },

    async readPanel(retry: boolean): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.view.kind !== (retry ? 'temporary' : 'hidden')) return;
      const { transport, context, locator, owner, presented } = binding;
      delete binding.snapshot;
      this.setData({ view: { kind: 'loading' }, notice: '',goalsReady:false });
      if(binding.recheck) {
        delete binding.offer;
        const result=await readRecheckFormulation(transport,context,locator,owner.signal,!retry&&!binding.pending);
        if(!owner.active||bindings.get(this)!==binding)return;
        const wasPending=!!binding.pending;
        binding.snapshot=result.snapshot;if(result.offer)binding.offer=result.offer;
        if(binding.pending&&!result.temporary&&(!result.offer||!sameRecheckOffer(binding.pending.offer,result.offer)))delete binding.pending;
        const notice=binding.pending?result.temporary?'暂时无法核实原提交，请重新读取。':'当前依据已重新核实，可以核对同一次提交。'
          :wasPending&&result.presented?result.alreadyConfirmed?'当前版本已经确认。':'已读取当前待核对的新版理解。这不是确认。':result.snapshot.notice??'';
        this.setData({view:result.temporary?{kind:'temporary'}:pendingView(result.snapshot.view,!!binding.pending),notice,goalsReady:result.alreadyConfirmed===true});
        return;
      }
      const { snapshot, temporary } = await readPanelFormulation(transport, context, locator, owner.signal, presented, retry);
      if (!owner.active) return;
      binding.snapshot = snapshot;
      this.setData({ view: temporary ? { kind: 'temporary' } : snapshot.view, notice: snapshot.notice ?? '' });
    },

    async beginOwnFactor():Promise<void> {
      const b=bindings.get(this);
      if(!b?.snapshot?.correction||this.data.view.kind!=='present'||!this.data.view.canAddFactor||this.data.reviewing) return;
      if(b.factorRecording){await this.recoverFactor(b);return;}
      this.setData({reviewing:'factorRecord',note:'',notice:'',factorPending:false,factorAdoptionPending:false});
    },
    showFactorRecording(b:Binding,result:Awaited<ReturnType<typeof recordOwnFactorSource>>):void{
      if(!b.owner.active||bindings.get(this)!==b)return;
      b.snapshot=result;if(result.recording)b.factorRecording=result.recording;else delete b.factorRecording;delete b.factorAdoption;
      // Neither the previous displayed materials nor the family's local
      // source/receipt are put in setData while current rights are unverified.
      const state=result.recording;
      this.setData({view:result.temporary?{kind:'temporary'}:result.view,notice:result.notice,
        reviewing:result.temporary||!state?'':state.kind==='recorded'?'factorAdopt':'factorRecord',
        note:result.temporary?'':state?.command.text??'',factorPending:state?.kind==='unknown',factorAdoptionPending:false});
    },
    showFactorAdoption(b:Binding,result:Awaited<ReturnType<typeof adoptOwnFactor>>):void{
      if(!b.owner.active||bindings.get(this)!==b)return;
      b.snapshot=result;
      if(!result.retainReceipt){delete b.factorRecording;delete b.factorAdoption;}
      else if(result.adoption)b.factorAdoption=result.adoption;else delete b.factorAdoption;
      this.setData({view:result.temporary?{kind:'temporary'}:result.view,notice:result.notice,
        reviewing:result.temporary||!b.factorRecording?'':'factorAdopt',note:result.temporary?'':b.factorRecording?.command.text??'',
        factorPending:false,factorAdoptionPending:!!b.factorAdoption});
    },
    async recoverFactor(b:Binding):Promise<void>{
      const state=b.factorRecording;
      if(!state||!b.owner.active||bindings.get(this)!==b)return;
      delete b.snapshot;
      this.setData({view:{kind:'loading'},reviewing:'',note:'',notice:'',goalsReady:false});
      if(state.kind==='recorded'&&b.factorAdoption){
        const result=await recoverOwnFactorAdoption(b.transport,b.context,b.locator,state.receipt,b.factorAdoption,b.owner.signal);
        this.showFactorAdoption(b,result);return;
      }
      const result=await recoverOwnFactorSource(b.transport,b.context,b.locator,state,b.owner.signal);
      this.showFactorRecording(b,result);
    },
    async submitFactorStep():Promise<void> {
      const b=bindings.get(this),step=this.data.reviewing,source=b?.snapshot?.correction;
      if(!b||!source||this.data.view.kind!=='present'||!this.data.view.canAddFactor||(step!=='factorRecord'&&step!=='factorAdopt'))return;
      const state=b.factorRecording,isRecord=step==='factorRecord';
      const prior=isRecord&&state?.kind==='unknown'?state:undefined;
      if(isRecord&&state?.kind==='recorded'||!isRecord&&state?.kind!=='recorded')return;
      const text=prior?.command.text??(isRecord?this.data.note.trim():state?.command.text);
      if(!text||text.length>2000)return;
      const previous=b.snapshot;
      this.setData({view:{kind:'submitting'},notice:'',goalsReady:false});
      const key=isRecord?prior?.command.key??await createKey():b.factorAdoption?.key??await createKey();
      if(!b.owner.active||bindings.get(this)!==b)return;
      if(!key){this.setData({view:previous!.view,notice:'暂时无法提交，请重试。'});return;}
      const args=[b.transport,b.context,b.locator] as const;
      if(isRecord){
        const result=await recordOwnFactorSource(...args,prior?.command.basis??source,text,key,b.owner.signal,prior);
        this.showFactorRecording(b,result);
      }else if(state?.kind==='recorded'){
        const result=await adoptOwnFactor(...args,state.receipt,key,b.owner.signal,b.factorAdoption);
        this.showFactorAdoption(b,result);
      }
    },

    reviewConfirmation(): void {
      const view = bindings.get(this)?.snapshot?.view;
      if (view?.kind === 'present' && view.canConfirm) this.setData({ reviewing: 'confirm', note: '', notice: '' });
    },

    reviewDispute(): void {
      const view = bindings.get(this)?.snapshot?.view;
      if (view?.kind === 'present' && view.canDispute) this.setData({ reviewing: 'dispute', note: '', notice: '' });
    },

    reviewCorrection(event: WechatMiniprogram.CustomEvent): void {
      const selected = event.currentTarget.dataset.index;
      const correction = bindings.get(this)?.snapshot?.correction;
      if (typeof selected !== 'number' || !Number.isInteger(selected) || !correction) return;
      const field = correction.items[selected]?.field;
      const original = this.data.view.kind === 'present' ? this.data.view.correctableItems[selected]?.text : undefined;
      if (original !== undefined) {
        this.setData({ reviewing: 'correction', original, selectedExplanation: selected, note: original, notice: '', sameSources:false, sameSourcesRequired:field==='primaryProblem'||field==='keyFactors' });
      }
    },

    toggleSameSources(): void {
      if (this.data.reviewing==='correction' && this.data.sameSourcesRequired) this.setData({sameSources:!this.data.sameSources});
    },

    updateNote(event: WechatMiniprogram.CustomEvent): void {
      const note: unknown = event.detail?.value;
      if (this.data.view.kind==='present' && (this.data.reviewing === 'dispute' || this.data.reviewing === 'correction' || this.data.reviewing === 'factorRecord' && !this.data.factorPending) && typeof note === 'string') this.setData({ note });
    },

    deferConfirmation(): void {
      if (this.data.view.kind !== 'present' || !this.data.view.canConfirm) return;
      this.cancelResponse();
      this.setData({ deferred: true, notice: '' });
    },

    resumeConfirmation(): void {
      this.setData({ deferred: false });
    },

    cancelResponse(): void {
      const b=bindings.get(this);
      if(this.data.view.kind==='submitting'||this.data.view.kind==='loading'||this.data.view.kind==='temporary')return;
      // A pause is not abandonment of an already dispatched command. A
      // recorded, settled source may instead be explicitly kept without use.
      if(b&&b.factorRecording?.kind!=='unknown'&&!b.factorAdoption){delete b.factorRecording;delete b.factorAdoption;}
      this.setData({reviewing:'',original:'',selectedExplanation:-1,note:'',factorPending:b?.factorRecording?.kind==='unknown',factorAdoptionPending:!!b?.factorAdoption});

    },

    async submitDispute(): Promise<void> {
      await this.submitResponse('dispute');
    },

    async submitConfirmation(): Promise<void> {
      await this.submitResponse('confirm');
    },

    async submitCorrection(): Promise<void> {
      await this.submitResponse('correction');
    },

    async submitResponse(decision: 'confirm' | 'dispute' | 'correction'): Promise<void> {
      const binding = bindings.get(this);
      const snapshot = binding?.snapshot;
      if (!binding || !snapshot || this.data.reviewing !== decision) return;
      if (decision === 'correction' ? !snapshot.correction : !snapshot.basis) return;
      const { transport, context, locator, owner } = binding;
      const { note, original, selectedExplanation, sameSources, sameSourcesRequired } = this.data;
      if(decision==='correction' && sameSourcesRequired && !sameSources) return;
      if (decision === 'correction' && (!note.trim() || note.trim() === original.trim())) return;
      delete binding.snapshot;
      this.setData({ view: { kind: 'submitting' }, reviewing: '', note: '', original: '', selectedExplanation: -1,
        notice: '', goalsReady: false });
      const key = await createKey();
      if (!owner.active) return;
      if (!key) {
        binding.snapshot = snapshot;
        this.setData({ view: snapshot.view, reviewing: decision, note, original, selectedExplanation,
          notice: '暂时无法提交，请重试。' });
        return;
      }
      if(binding.recheck && snapshot.view.kind==='present' && snapshot.view.recheckMaterial) {
        const fresh=await readRecheckFormulation(transport,context,locator,owner.signal,false);
        if(!owner.active||bindings.get(this)!==binding)return;
        const displayed=snapshot.basis??snapshot.correction;
        if(!displayed||!fresh.presented||fresh.alreadyConfirmed||!sameResponseBasis(fresh.presented,displayed)
          ||fresh.snapshot.view.kind!=='present'||JSON.stringify(snapshot.view.recheckMaterial)!==JSON.stringify(fresh.snapshot.view.recheckMaterial)) {
          binding.snapshot=fresh.snapshot;
          this.setData({view:fresh.temporary?{kind:'temporary'}:fresh.snapshot.view,notice:'当前版本或可见材料已变化，请重新核对。'});return;
        }
      }
      const result = decision === 'correction' && snapshot.correction
        ? await correctDisplayedField(transport, context, locator, snapshot.correction, selectedExplanation, note, key, owner.signal, sameSources)
        : decision !== 'correction' && snapshot.basis
          ? await respondToDisplayedFormulation(decision, transport, context, locator, snapshot.basis,
            decision === 'dispute' ? note : '', key, owner.signal)
          : undefined;
      if (!result) return;
      if (!owner.active) return;
      binding.snapshot = result;
      this.setData({ view: result.view, notice: result.notice, goalsReady: result.goalsReady === true });
    },

    openGoal(): void {
      if (this.data.goalsReady) this.triggerEvent('opengoal');
    },

    clear(): void {
      bindings.get(this)?.owner.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, reviewing: '', deferred: false, note: '', original: '', selectedExplanation: -1, sameSourcesRequired:false,sameSources:false, notice: '', goalsReady: false, factorPending:false,factorAdoptionPending:false });
    },
  },

  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
