import { protectionSession, type ProtectionView } from '../action-feedback/protection-observations';
import { readMaintenance } from '../action-feedback/maintenance';
import type { MaintenanceView } from '../action-feedback/maintenance';
import type { AssessmentPrompt, SummaryDocument } from '../assessment-response/prompt';
import { currentFamilyEntryHost } from '../../family-entry-host';
import type { FamilyEntryHandoff } from '../../family-entry-host';
import { readConfiguredTransport } from '../../configured-api';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { readFamilySession, signInToFamily } from './session';
import type { ApprovedOrdinaryWechatEntry, ChildParticipationSession, EntryContext as OrdinaryEntryContext, FamilySignIn } from './session';
import { createOwnReceiptReads } from '../parent-data-rights/receipt-reader';
import type { ReceiptReads } from '../parent-data-rights/receipt-reader';
import type { ActiveReentryComponent } from '../participation/active-reentry';
import type { Transport } from '../../transport/index';
import { forgetFreshInitialStatement } from '../initial-statement/fresh-statement';
import { getForegroundReceiptMemory } from '../initial-statement/receipt-memory';
import type { NewlyCreatedAssessmentChild } from '../initial-assessment-start/index';
import type { CheckWriteAdmission, InitialStatementContext } from '../initial-statement/screen';
import { readExecutionTasks } from '../action-feedback/task-feedback';
import { recordLabels } from '../action-feedback/execution-labels';
import { bindCaregiverPlanReceipt, clearCaregiverPlanReceipt } from '../action-feedback/draft-receipt';
import type { PlanningContext } from '../action-feedback/planning';
import type { ConfirmedReturnReviewTarget } from '../plan-followups/reader';
import type { PhoneContractContext } from '../phone-contract/reader';
import type { CaseClosureContext } from '../case-closure/reader';
import type { CaseHistoryContext } from '../case-history/primary-switch';
import type { FirstProblemContext } from '../first-problem/index';
import type { FamilyEstablishmentContext } from '../family-establishment/index';
import { neutralShareCard } from '../parent-invite/share-card';
import type { ParentInviteShareContent } from '../parent-invite/share-card';
import type { NewChildReceipt, ParentInviteContext } from '../parent-invite/index';
import type { BindingConfirmationContext, BindingTarget } from '../binding-confirmation/commands';
import type { ChildProfileContext } from '../child-profile/commands';
import type { GuardianConsentContext } from '../guardian-consent/consent';
import type { AllianceReviewTarget, ContractReviewTarget } from '../family-review/reader';
import type { FamilyReviewContext } from '../family-review/reader';
import type { UnderstandingGoalContext } from '../understanding-goal/goal';
import type { PriorAssessmentContext } from '../prior-assessment-start/screen';
import { createEntryScreen } from './entry-screen';
import type { EntryView, ParentSection } from './entry-screen';
import { createJourney } from './journey';
import type { AuthorisedReadContext, CaseLocator, CurrentProblem, PresentedUnderstanding } from './journey';

interface OwnSectionComponent {
  bindSessionExpiry?(onReturnSessionExpired: () => void): void;
  configure(transport: Transport, context: AuthorisedReadContext): void;
  clear(): void;
}
interface OwnReceiptsComponent {
  configure(reads: ReceiptReads): void;
  clear(): void;
}

interface StatementComponent {
  configure(transport: Transport, context: InitialStatementContext, locator: CaseLocator, check: CheckWriteAdmission): void;
  clear(): void;
  forgetReceipt?(): void;
}

interface PhoneContractComponent {
  configure(transport: Transport, context: PhoneContractContext, locator: CaseLocator): void;
  clear(): void;
}

interface ReviewAllianceComponent extends PhoneContractComponent {
  openReviewTarget(target?: AllianceReviewTarget): Promise<void>;
}

interface ReviewContractComponent extends PhoneContractComponent {
  openReviewContract(contract?: ContractReviewTarget): Promise<void>;
}

interface ContractPreparationComponent extends PhoneContractComponent {
  openContractSupervision(contract: ContractReviewTarget): Promise<void>;
}

type ReviewReturn = { path: 'A5001'; target?: AllianceReviewTarget }
  | { path: 'A5002'; contract?: ContractReviewTarget };

interface PlanComponent {
  configure(transport: Transport, context: PlanningContext, locator: CaseLocator, focusTask?: string, reviewTarget?: ConfirmedReturnReviewTarget): void;
  clear(): void;
}

interface UnderstandingGoalComponent {
  configure(transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator): void;
  takeConfirmedReturn(): CaseLocator | undefined;
  loadRecheckUnderstanding(): Promise<void>;
  loadPresentedUnderstanding(presented: PresentedUnderstanding): Promise<void>;
  leaveGoalChapter?(): void;
  clear(): void;
}

interface AssessmentResponseComponent {
  configure(transport: Transport, context: AuthorisedReadContext, prompt: AssessmentPrompt, beginChoice?: () => boolean): void;
  clear(): void;
}

interface FamilyReviewComponent {
  configure(transport: Transport, context: FamilyReviewContext, locator: CaseLocator): void;
  bindSessionExpiry?(sessionExpired: () => void): void;
  clear(): void;
}

interface InitialAssessmentComponent {
  configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, newChild?: NewlyCreatedAssessmentChild): void;
  rememberNewChild(child: NewlyCreatedAssessmentChild): void;
  clear(): void;
}

interface PriorAssessmentComponent {
  configure(transport: Transport, context: PriorAssessmentContext, locator: CaseLocator): void;
  clear(): void;
}

type PageContext = PriorAssessmentContext & InitialStatementContext & PhoneContractContext & PlanningContext & UnderstandingGoalContext & FamilyReviewContext & GuardianConsentContext & CaseHistoryContext & FirstProblemContext & ChildProfileContext & ParentInviteContext & BindingConfirmationContext & CaseClosureContext;

type PreFamilyContext = FamilyEstablishmentContext & { familyId?: never } & Pick<OrdinaryEntryContext, 'dataReceiptEntry'>;
export type EntryContext = PageContext | PreFamilyContext;

interface EstablishmentComponent {
  configure(transport: Transport, context: FamilyEstablishmentContext): void;
  refreshFamily(): Promise<void>;
  clear(): void;
}

interface FirstProblemComponent {
  configure(transport: Transport, context: FirstProblemContext): void;
  refresh(): Promise<void>;
  clear(): void;
}

interface ParentInviteComponent {
  configure(transport: Transport, context: ParentInviteContext, target: NewChildReceipt): void;
  bindSessionExpiry?(expireSession: () => void): void;
  shareInvitation(event: WechatMiniprogram.Page.IShareAppMessageOption): ParentInviteShareContent;
  clear(): void;
}

interface BindingConfirmationComponent {
  configure(transport: Transport, context: BindingConfirmationContext, target: BindingTarget): void;
  clear(): void;
}

interface CaseHistoryComponent extends OwnSectionComponent {
  bindSessionExpiry?(sessionExpired: () => void): void;
  readHistory(selectedId: string): Promise<void>;
  loadHistory(): Promise<void>;
}

interface GuardianConsentComponent extends OwnSectionComponent {
  openConsent(): Promise<void>;
}

interface FollowupsComponent {
  configure(transport: Transport, context: PlanningContext, locator: CaseLocator, slot?: ReturnType<typeof bindCaregiverPlanReceipt>, onExpired?: () => void): void;
  openFollowups(): Promise<void>;
  clear(): void;
}

interface CaseClosureComponent {
  configure(transport: Transport, context: CaseClosureContext, locator: CaseLocator, onUnauthenticated: () => void): void;
  clear(): void;
}

type ChildEntry = {
  transport: Transport;
  approval: ApprovedOrdinaryWechatEntry;
  actor: ChildParticipationSession;
};

type SavedSummaryView = { kind: 'loading' } | { kind: 'unavailable'; notice: string }
  | { kind: 'document'; document: SummaryDocument };

type PlanResume = {
  locator: CaseLocator;
  taskId?: string;
  reviewTarget?: ConfirmedReturnReviewTarget;
};

// Panels are presentation only. Components stay mounted so drafts, validation
// and the original permission / receipt lifecycle belong to their owners.
const chapters = {
  story: '最初的记录与评估',
  goal: '理解与目标',
  plan: '照护计划',
  alliance: '家庭联盟',
  contract: '手机使用约定',
  review: '回顾与复盘',
} as const;
type Chapter = keyof typeof chapters;
const mineTitles = {
  rights: '本人资料与授权', child: '孩子档案', history: '过往问题', consent: '监护同意', followups: '回访与提醒',
} as const;
type MinePanel = keyof typeof mineTitles;
type PanelState = { data: { view: { kind: string } } };
type FamilyDisplay = EntryView & {
  section?: ParentSection;
  canReadOwnReceipts?: true;
  canEstablishFamily?: true;
  canStartProblem?: true;
  canCreateChildProfile?: true;
  canInviteNewChild?: true;
  canConfirmNewChildBinding?: true;
  homeActionLabel?: string;
  homeActionText?: string;
  timing?: string;
  observation?: string;
  lastReport?: { time: string; action: string; label: string };
  canCloseCase?: true;
};

function matchesIntake(current: CurrentProblem, original: CaseLocator): boolean {
  return current.kind === 'current' && current.status === 'OPEN' && current.phase === 'INTAKE'
    && current.caseId === original.caseId && current.version === original.version;
}

Page({
  data: {
    chapter: '' as Chapter | '',
    chapters,
    mineTitles,
    intakeChanged: false,
    returnToIntake: '' as '' | 'ready' | 'checking' | 'busy',
    allianceTitle: '',
    inAllianceTarget: false,
    minePanel: '' as MinePanel | '',
    contractVisible: false,
    reviewVisible: false,
    compactHeader: false,
    capsuleTop: 44,
    capsuleHeight: 32,
    dateLabel: '',
    greeting: '你好，家长',
    childEntryVisible: false,
    wechatRetry: false,
    wechatEntry: 'idle' as 'idle' | 'available' | 'checking',
    sessionNotice: '',
    mayLogOut: false,
    closureNotice: '',
    myFollowupPlanAvailable: false,
    myFollowups: 'closed' as 'closed' | 'loading' | 'unavailable' | 'ready',
    protection: null as ProtectionView | null,
    canReadProtection: false,
    maintenance: null as MaintenanceView | null,
    savedSummary: null as SavedSummaryView | null,
    entry: { kind: 'loading' } as FamilyDisplay,
  },
  visibleSection: undefined as ParentSection | undefined,
  screen: undefined as ReturnType<typeof createEntryScreen> | undefined,
  viewSequence: 0,
  mineReturn: '' as 'rights' | '',
  receiptSubject: undefined as string | undefined,
  connectedContext: undefined as EntryContext | undefined,
  connectedTransport: undefined as Transport | undefined,
  runtimeEntry: undefined as FamilyEntryHandoff | undefined,
  runtimeRead: 0,
  stopWatchingEntry: undefined as (() => void) | undefined,
  loginOffer: undefined as { transport: Transport; approval: ApprovedOrdinaryWechatEntry } | undefined,
  pendingSignIn: undefined as Extract<FamilySignIn, { kind: 'identity-unconfirmed' | 'family-unconfirmed' }> | undefined,
  loginOwner: undefined as RequestOwner | undefined,
  childEntry: undefined as ChildEntry | undefined,
  issuedSession: undefined as { bearerToken: string; expiresAt: number } | undefined,
  sessionTimer: undefined as ReturnType<typeof setTimeout> | undefined,
  followupOwner: undefined as RequestOwner | undefined,
  myFollowupLocator: undefined as CaseLocator | undefined,
  protectionReader: undefined as ReturnType<typeof protectionSession> | undefined,
  protectionLocator: undefined as CaseLocator | undefined,
  homeRead: undefined as RequestOwner | undefined,
  lastIntake: undefined as CaseLocator | undefined,
  openingIntake: undefined as CaseLocator | undefined,
  focusedStory: false,
  lastConfirmedCase: undefined as string | undefined,
  homePlan: undefined as PlanResume | undefined,
  pendingPlan: undefined as PlanResume | undefined,
  closureLocator: undefined as CaseLocator | undefined,
  closedRecord: undefined as string | undefined,
  newChildReceipt: undefined as NewChildReceipt | undefined,
  initialAssessmentChild: undefined as { caseId: string; targetPersonId: string } | undefined,
  childIntakeRead: undefined as RequestOwner | undefined,
  summaryOwner: undefined as RequestOwner | undefined,

  positionHeader(): void {
    if (typeof wx === 'undefined') return;
    const capsule = wx.getMenuButtonBoundingClientRect?.();
    const inset = wx.getWindowInfo?.().statusBarHeight;
    const capsuleTop = capsule && capsule.top > 0 ? capsule.top : (inset ?? 36) + 8;
    const capsuleHeight = capsule && capsule.height > 0 ? capsule.height : 32;
    this.setData({ capsuleTop, capsuleHeight });
  },

  onPageScroll({ scrollTop }: { scrollTop: number }): void {
    const compactHeader = scrollTop > 4;
    if (compactHeader !== this.data.compactHeader) this.setData({ compactHeader });
  },

  onResize(): void {
    this.positionHeader();
  },

  alliancePanelChanged(event: WechatMiniprogram.CustomEvent<{ panel: string }>): void {
    if (this.data.entry.kind !== 'detail') return;
    const panel = event.detail?.panel;
    const allianceTitle = panel === 'selection' ? '目标清单' : panel === 'preparation' ? '家庭联盟准备'
      : panel === 'actions' ? '行动与反馈' : panel === 'target' ? '目标详情' : '';
    if (allianceTitle !== this.data.allianceTitle) this.setData({ allianceTitle, inAllianceTarget: panel === 'target' });
  },

  backToAlliance(): void {
    if (this.data.entry.kind !== 'detail' || this.data.chapter !== 'alliance') return;
    this.connectedComponent<ReviewAllianceComponent & { returnToAlliance(): void }>('#action-feedback')?.returnToAlliance();
  },

  showChapter(event: WechatMiniprogram.BaseEvent): void {
    if (this.data.entry.kind !== 'detail' || this.data.entry.focusUnderstanding) return;
    const value: unknown = event.currentTarget.dataset.chapter;
    if (typeof value !== 'string' || (value !== '' && !Object.prototype.hasOwnProperty.call(chapters, value))) return;
    if ((value === 'review' && !this.data.reviewVisible) || (value === 'contract' && !this.data.contractVisible)) return;
    if (this.data.chapter === 'goal' && value !== 'goal') {
      this.connectedComponent<UnderstandingGoalComponent>('#understanding-goal')?.leaveGoalChapter?.();
    }
    if (this.data.chapter === 'review' && value !== 'review') {
      this.connectedComponent<FamilyReviewComponent & { returnToReviewChoices(): void }>('#family-review')?.returnToReviewChoices();
    }
    this.closeSavedSummary();
    const scrollToTop = () => {
      if (typeof wx !== 'undefined') wx.pageScrollTo?.({ scrollTop: 0, duration: 0 });
    };
    if (value === '' && this.focusedStory) {
      void this.screen?.select('progress');
      scrollToTop();
      return;
    }
    const target = value === '' && this.data.chapter === 'goal'
      ? this.connectedComponent<UnderstandingGoalComponent>('#understanding-goal')?.takeConfirmedReturn()
      : undefined;
    if (target && target.caseId === this.lastConfirmedCase) {
      void this.screen?.open(target);
      scrollToTop();
      return;
    }
    this.setData({ chapter: value as Chapter | '' }, scrollToTop);
  },

  onShow(): void {
    this.positionHeader();
    const now = new Date();
    const hour = now.getHours();
    this.setData({
      dateLabel: (now.getMonth() + 1) + '月' + now.getDate() + '日',
      greeting: hour < 6 ? '你好，家长' : hour < 12 ? '早上好，家长' : hour < 18 ? '下午好，家长' : '晚上好，家长',
    });
    const host = currentFamilyEntryHost();
    this.stopWatchingEntry?.();
    this.stopWatchingEntry = host?.watchFamilyEntry(entry => this.applyRuntimeEntry(entry));
    const entry = host?.readFamilyEntry();
    if (entry || this.runtimeEntry) {
      this.applyRuntimeEntry(entry, true);
      return;
    }
    if (this.childEntry) {
      this.refreshChildEntry();
      return;
    }
    const wasSignedIn = Boolean(this.issuedSession);
    this.scheduleSessionExpiry();
    if (wasSignedIn && !this.issuedSession) return;
    if (this.screen) {
      void this.screen.refresh();
      return;
    }
    const sequence = ++this.viewSequence;
    readConfiguredTransport(transport => {
      if (sequence === this.viewSequence) this.connectJourney(transport);
    });
  },

  applyRuntimeEntry(entry?: FamilyEntryHandoff, returning = false): void {
    const read = ++this.runtimeRead;
    if (!entry) {
      if (this.runtimeEntry) this.leaveFamilySession('当前会话已退出。', false);
      return;
    }
    if (entry === this.runtimeEntry && this.childEntry) {
      if (returning) this.refreshChildEntry();
      return;
    }
    if (entry.kind === 'session' && (!Number.isFinite(entry.expiresAt) || entry.expiresAt <= Date.now())) {
      if (entry !== this.runtimeEntry) this.runtimeEntry = entry;
      this.leaveFamilySession('当前会话已过期。');
      return;
    }
    if (entry === this.runtimeEntry && entry.kind === 'session' && this.connectedContext === entry.context) {
      this.scheduleSessionExpiry();
      if (returning) void this.screen?.refresh();
      return;
    }
    const previous = this.runtimeEntry;
    const sameOrdinarySession = previous?.kind === 'session' && previous.source === 'ordinary'
      && entry.kind === 'session' && entry.source === 'ordinary' && previous.apiOrigin === entry.apiOrigin
      && previous.context.accountId === entry.context.accountId && previous.context.personId === entry.context.personId
      && previous.context.familyId === entry.context.familyId && previous.context.bearerToken === entry.context.bearerToken;
    if (previous && previous !== entry && !sameOrdinarySession) this.leaveFamilySession('', false);
    this.loginOwner?.cancel();
    this.runtimeEntry = entry;
    readConfiguredTransport((transport, apiOrigin) => {
      if (read !== this.runtimeRead || entry !== this.runtimeEntry) return;
      if (!transport || apiOrigin !== entry.apiOrigin) {
        this.leaveFamilySession('暂时无法核对此入口的服务。');
        return;
      }
      if (entry.kind === 'sign-in') {
        this.connectJourney(transport);
        this.offerApprovedWechatEntry(transport, entry.approval);
      } else {
        this.issuedSession = { bearerToken: entry.context.bearerToken, expiresAt: entry.expiresAt };
        this.scheduleSessionExpiry();
        this.connectJourney(transport, entry.context);
      }
    });
  },

  offerApprovedWechatEntry(transport: Transport, approval: ApprovedOrdinaryWechatEntry): void {
    // Trusted entry hosts may offer ordinary sign-in only after actual admission.
    // Public service responses, launch parameters and environment origin never call this.
    if (approval.ordinaryWechatLogin !== 'APPROVED_ACCOUNT_CREATION_OR_REUSE'
      || this.connectedContext || this.issuedSession || this.loginOwner?.active) return;
    this.loginOffer = { transport, approval };
    this.setData({ wechatEntry: 'available', wechatRetry: false, sessionNotice: '' });
  },

  async beginWechatSignIn(): Promise<void> {
    const offer = this.loginOffer;
    if (!offer || this.loginOwner?.active || this.connectedContext || this.issuedSession) return;
    const owner = createRequestOwner();
    this.loginOwner = owner;
    this.setData({ wechatEntry: 'checking', sessionNotice: '' });
    const pending = this.pendingSignIn;
    const result = pending && pending.session.expiresAt > Date.now()
      ? await readFamilySession(offer.transport, pending.context, pending.session.expiresAt, owner.signal)
      : await signInToFamily(offer.transport, offer.approval, owner.signal);
    if (!owner.active || this.loginOffer !== offer) return;
    this.loginOwner = undefined;
    if (result.kind === 'unavailable') {
      this.pendingSignIn = undefined;
      this.setData({ wechatEntry: 'available', wechatRetry: false, sessionNotice: '暂时无法核对本人会话。' });
      return;
    }
    if (result.kind === 'identity-unconfirmed' || result.kind === 'family-unconfirmed') {
      this.pendingSignIn = result;
      this.setData({ wechatEntry: 'available', wechatRetry: true, sessionNotice: result.kind === 'identity-unconfirmed'
        ? '暂时无法核对本人会话。' : '已核对本人，暂时无法确认当前家庭。' });
      return;
    }

    this.pendingSignIn = undefined;
    this.loginOffer = undefined;
    this.issuedSession = result.session;
    if (result.kind === 'child') {
      const child = { ...offer, actor: result.context };
      this.childEntry = child;
      this.connectedTransport = offer.transport;
      this.screen?.clear();
      this.screen = undefined;
      this.setData({ childEntryVisible: true, wechatEntry: 'idle', wechatRetry: false, mayLogOut: true }, () => {
        if (this.childEntry === child) this.refreshChildEntry();
      });
      return;
    }
    this.scheduleSessionExpiry();
    this.setData({ wechatEntry: 'idle', wechatRetry: false, mayLogOut: true });
    const host = currentFamilyEntryHost();
    const entry = this.runtimeEntry;
    if (host && entry?.kind === 'sign-in' && host.readFamilyEntry() === entry) {
      const signedIn: FamilyEntryHandoff = { kind: 'session', source: 'ordinary', apiOrigin: entry.apiOrigin,
        context: result.context, expiresAt: result.session.expiresAt, reentryApproval: entry.approval };
      this.runtimeEntry = signedIn;
      this.connectJourney(offer.transport, result.context);
      host.provideFamilyEntry(signedIn);
    } else this.connectJourney(offer.transport, result.context);
    if (result.kind === 'no-family') this.setData({ sessionNotice: '已核对本人。当前没有关联的家庭。' });
    if (result.kind === 'own-receipts-only') this.setData({ sessionNotice: '已核对本人。当前无法查看家庭资料。' });
  },

  refreshChildEntry(): void {
    const child = this.childEntry;
    if (!child) return;
    this.scheduleSessionExpiry();
    if (this.childEntry !== child) return;
    this.connectedComponent<ActiveReentryComponent>('#active-child-reentry')?.configure(child.transport, child.actor, () => {
      if (this.childEntry === child) this.expireChildEntry(child, '当前会话已失效，请重新登录。');
    });
  },

  expireChildEntry(child: ChildEntry, notice: string): void {
    const entry = this.runtimeEntry;
    this.leaveFamilySession(notice, false);
    this.runtimeEntry = entry;
    this.offerApprovedWechatEntry(child.transport, child.approval);
    this.setData({ sessionNotice: notice });
  },

  scheduleSessionExpiry(): void {
    this.cancelSessionTimer();
    const session = this.issuedSession;
    if (!session) return;
    const remaining = session.expiresAt - Date.now();
    if (remaining <= 0) {
      const notice = '当前会话已过期。';
      if (this.childEntry) this.expireChildEntry(this.childEntry, notice);
      else this.leaveFamilySession(notice);
      return;
    }
    this.sessionTimer = setTimeout(() => this.scheduleSessionExpiry(), Math.min(remaining, 2_147_483_647));
  },

  cancelSessionTimer(): void {
    if (this.sessionTimer !== undefined) clearTimeout(this.sessionTimer);
    this.sessionTimer = undefined;
  },

  leaveFamilySession(notice: string, withdraw = true): void {
    const entry = this.runtimeEntry;
    this.runtimeEntry = undefined;
    if (withdraw && entry) currentFamilyEntryHost()?.withdrawFamilyEntry(entry);
    this.forgetStatementReceipt();
    this.loginOwner?.cancel();
    this.loginOwner = undefined;
    this.loginOffer = undefined;
    this.pendingSignIn = undefined;
    this.issuedSession = undefined;
    this.childEntry = undefined;
    this.connectedComponent<ActiveReentryComponent>('#active-child-reentry')?.clear();
    this.cancelSessionTimer();
    this.receiptSubject = undefined;
    this.connectJourney(this.connectedTransport);
    this.setData({ childEntryVisible: false, wechatEntry: 'idle', mayLogOut: false, sessionNotice: notice });
  },

  expireClosureSession(context: EntryContext, entry: FamilyEntryHandoff | undefined): void {
    if (this.connectedContext !== context || this.runtimeEntry !== entry) return;
    const host = currentFamilyEntryHost();
    if (entry !== host?.readFamilyEntry()) return;
    const notice = '当前会话已失效，请重新登录。';
    this.leaveFamilySession(notice);
    if (entry?.kind === 'session' && entry.source === 'ordinary' && entry.reentryApproval && !host?.readFamilyEntry()) {
      host?.provideFamilyEntry({ kind: 'sign-in', apiOrigin: entry.apiOrigin, approval: entry.reentryApproval });
      this.setData({ sessionNotice: notice });
    }
  },

  async logOut(): Promise<void> {
    const transport = this.connectedTransport;
    const bearerToken = this.connectedContext?.bearerToken ?? this.issuedSession?.bearerToken;
    if (!transport || !bearerToken) return;
    const child = this.childEntry;
    const entry = this.runtimeEntry;
    this.leaveFamilySession('已退出当前页面，正在核对账号退出结果。', !child);
    if (child) this.runtimeEntry = entry;
    const result = await transport.request('/api/v1/auth/logout', 'post', { bearerToken });
    if (this.connectedContext || this.issuedSession || this.loginOffer || (child && this.runtimeEntry !== entry)) return;
    if (child) this.offerApprovedWechatEntry(child.transport, child.approval);
    this.setData({ sessionNotice: result.kind === 'data' && result.status === 204
      ? '当前账号已退出。' : result.kind === 'http' && result.status === 401
        ? '当前会话已失效，本机已清除会话。' : '本机已清除会话，暂时无法核实服务端退出结果。' });
  },

  forgetStatementReceipt(): void {
    const statement = this.connectedComponent<StatementComponent>('#initial-statement');
    if (statement?.forgetReceipt) statement.forgetReceipt();
    else void getForegroundReceiptMemory().forget();
  },

  connectJourney(transport?: Transport, session?: EntryContext, openedCase?: CaseLocator): void {
    this.closeSavedSummary();
    if (this.connectedContext !== session) {
      this.clearFreshConcern();
      this.connectedComponent<OwnReceiptsComponent>('#own-request-receipts')?.clear();
    }
    if (session) {
      this.loginOwner?.cancel();
      this.loginOwner = undefined;
      this.loginOffer = undefined;
      this.setData({ wechatEntry: 'idle', sessionNotice: '' });
      if (this.issuedSession && session.bearerToken !== this.issuedSession.bearerToken) {
        this.issuedSession = undefined;
        this.cancelSessionTimer();
      }
    }
    const context = session?.familyId !== undefined ? session as PageContext : undefined;
    const personalContext = session && session.familyId === undefined ? session : undefined;
    const preFamily = personalContext && !personalContext.readOnly
      && personalContext.dataReceiptEntry !== 'FAMILY_ACCESS_DENIED' ? personalContext : undefined;
    if (!context || this.connectedContext !== session) clearCaregiverPlanReceipt();
    this.clearInitialAssessment();
    this.connectedContext = session;
    this.setData({ mayLogOut: Boolean(session || this.issuedSession) });
    this.connectedTransport = transport;
    if (context) {
      const subject = JSON.stringify([context.accountId, context.personId, context.familyId]);
      if (this.receiptSubject && this.receiptSubject !== subject) {
        this.forgetStatementReceipt();
      }
      this.receiptSubject = subject;
    }
    this.pendingPlan = undefined;
    this.closedRecord = undefined;
    this.setData({ closureNotice: '' });
    this.screen?.dispose();
    const journey = transport && createJourney(transport);
    const afterAdviceEntry = this.runtimeEntry;

    this.screen = createEntryScreen(journey && {
      ...journey,
      readAuthorisedReturn: async (viewer, selected, signal) => {
        const detail = await journey.readAuthorisedReturn(viewer, selected, signal);
        if (selected !== this.openingIntake || detail.kind !== 'return-detail') return detail;
        if (detail.record.status !== 'OPEN' || detail.record.phase !== 'INTAKE') return { kind: 'unknown' };
        // A positive statement grant already included a final manager check. A missing
        // grant is ambiguous: a recorded statement does not bar choosing a child.
        if (!detail.initialStatementAllowed) {
          const current = await journey.readAuthorisedCurrent(viewer, signal, true);
          if (current.kind === 'session-unavailable') return current;
          if (!matchesIntake(current, selected)) return { kind: 'unknown' };
        }
        return detail;
      },
    }, (entry, locator, prompt, presented) => {
      const sequence = ++this.viewSequence;
      this.summaryOwner?.cancel();
      this.summaryOwner = undefined;
      const opening = this.openingIntake;
      // Only the loading view of this particular open may carry the shortcut forward.
      if (entry.kind !== 'loading' || this.data.entry.kind !== 'mine') this.openingIntake = undefined;
      const story = !!opening && entry.kind === 'detail' && entry.canCheckPriorAssessment
        && locator?.caseId === opening.caseId && locator.version === opening.version;
      this.focusedStory = story;
      if (opening && entry.kind !== 'loading' && !story) this.clearInitialAssessment();
      this.clearMyFollowups();
      if (entry.kind === 'unavailable' || entry.kind === 'safety' || entry.kind === 'no-current'
        || (locator && this.lastConfirmedCase && locator.caseId !== this.lastConfirmedCase)) {
        this.clearFreshConcern();
      }
      if (locator && this.initialAssessmentChild && this.lastIntake?.version !== locator.version) this.clearInitialAssessment();
      if (locator && entry.kind !== 'safety') {
        this.lastConfirmedCase = locator.caseId;
        this.lastIntake = (entry.kind === 'detail' && entry.canCheckPriorAssessment)
          || (entry.kind === 'current' && entry.statusLabel === '处理中' && entry.phaseLabel === '初步了解')
          ? locator : undefined;
      }
      if (entry.kind === 'unavailable' || entry.kind === 'safety' || entry.kind === 'no-current'
        || (locator && this.initialAssessmentChild && locator.caseId !== this.initialAssessmentChild.caseId)) {
        this.clearInitialAssessment();
      }
      if (entry.kind !== 'detail' || !entry.canCheckPriorAssessment) {
        this.connectedComponent<InitialAssessmentComponent>('#initial-assessment-start')?.clear();
      }
      this.closeProtectionObservations();
      this.protectionLocator = undefined;
      this.homeRead?.cancel();
      this.homePlan = undefined;
      this.closureLocator = undefined;
      const canCloseCase = !story && entry.kind === 'detail' && !entry.focusUnderstanding && entry.statusLabel === '处理中'
        && !!context && !context.readOnly;
      // Cancel any confirmation before another result can replace the selected Case.
      if (!canCloseCase) this.connectedComponent<CaseClosureComponent>('#case-closure')?.clear();
      const canEstablishFamily = preFamily && entry.kind !== 'loading' && entry.kind !== 'unconfigured';
      const canReadOwnReceipts = personalContext?.dataReceiptEntry && !personalContext.readOnly
        && entry.kind !== 'loading' && entry.kind !== 'unconfigured';
      const firstProblem = entry.kind === 'no-current' && !context?.readOnly ? context : undefined;
      if (!firstProblem) this.connectedComponent<FirstProblemComponent>('#first-problem')?.clear();
      if (!canEstablishFamily) this.connectedComponent<EstablishmentComponent>('#family-establishment')?.clear();
      if (entry.kind === 'safety') clearCaregiverPlanReceipt();
      if (entry.kind !== 'mine') {
        this.clearNewChildTarget();
        this.connectedComponent<OwnSectionComponent>('#case-history')?.clear();
        this.connectedComponent<OwnSectionComponent>('#guardian-consent')?.clear();
        this.connectedComponent<OwnSectionComponent>('#parent-data-rights')?.clear();
        this.connectedComponent<OwnSectionComponent>('#child-profile')?.clear();
      }
      if (!prompt) this.connectedComponent<AssessmentResponseComponent>('#assessment-response')?.clear();
      if (!locator) this.connectedComponent<FamilyReviewComponent>('#family-referrals')?.clear();
      if (!locator || entry.kind === 'safety') {
        this.connectedComponent<StatementComponent>('#initial-statement')?.clear();
        this.connectedComponent<PriorAssessmentComponent>('#prior-assessment-start')?.clear();
        this.connectedComponent<PhoneContractComponent>('#phone-contract')?.clear();
        this.connectedComponent<PhoneContractComponent>('#phone-contract-preparation')?.clear();
        this.connectedComponent<PhoneContractComponent>('#a2001-first-answer')?.clear();
        this.connectedComponent<PhoneContractComponent>('#action-feedback')?.clear();
        this.connectedComponent<PlanComponent>('#caregiver-plan')?.clear();
        this.connectedComponent<UnderstandingGoalComponent>('#understanding-goal')?.clear();
        this.connectedComponent<FamilyReviewComponent>('#family-review')?.clear();
      }
      const view = entry.kind === 'detail' ? {
        ...entry,
      } : entry;
      this.mineReturn = '';
      const canReadProtection = !!context && !context.readOnly && !!locator && this.visibleSection === 'home'
        && entry.kind === 'current' && entry.statusLabel === '处理中' && entry.phaseLabel === '回顾';
      if (canReadProtection) this.protectionLocator = locator;
      this.setData({ canReadProtection, maintenance: null, intakeChanged: false, savedSummary: null, chapter: story ? 'story' : '', minePanel: '', allianceTitle: '', inAllianceTarget: false, contractVisible: false, reviewVisible: false, entry: {
        ...view,
        ...(prompt?.nodeCode === 'A2001' && context && !context.readOnly ? { firstAnswer: true } : {}),
        ...(canCloseCase ? { canCloseCase: true } : {}),
        ...(this.visibleSection ? { section: this.visibleSection } : {}),
        ...(canReadOwnReceipts ? { canReadOwnReceipts: true } : {}),
        ...(canEstablishFamily ? { canEstablishFamily: true } : {}),
        ...(firstProblem ? { canStartProblem: true } : {}),
        ...(entry.kind === 'mine' && context && !context.readOnly ? { canCreateChildProfile: true } : {}),
      } }, () => {
        if (sequence !== this.viewSequence || !transport || !journey || session !== this.connectedContext) return;
        if (firstProblem) this.connectedComponent<FirstProblemComponent>('#first-problem')?.configure(transport, firstProblem);
        if (canEstablishFamily) {
          this.connectedComponent<EstablishmentComponent>('#family-establishment')?.configure(transport, preFamily);
          return;
        }
        if (!context) return;
        if (entry.kind === 'mine') {
          const history = this.connectedComponent<CaseHistoryComponent>('#case-history');
          const runtimeEntry = this.runtimeEntry;
          history?.configure(transport, context);
          history?.bindSessionExpiry?.(() => this.expireClosureSession(context, runtimeEntry));
          if (this.closedRecord) {
            const closedRecord = this.closedRecord;
            this.closedRecord = undefined;
            void history?.readHistory(closedRecord);
          }
          this.connectedComponent<OwnSectionComponent>('#guardian-consent')?.configure(transport, context);
          const rights = this.connectedComponent<OwnSectionComponent>('#parent-data-rights');
          rights?.configure(transport, context);
          rights?.bindSessionExpiry?.(() => this.expireClosureSession(context, runtimeEntry));
          if (!context.readOnly) {
            const childProfile = this.connectedComponent<OwnSectionComponent>('#child-profile');
            childProfile?.configure(transport, context);
            childProfile?.bindSessionExpiry?.(() => this.expireClosureSession(context, runtimeEntry));
          }
          return;
        }
        if (prompt) {
          const answer = prompt.nodeCode === 'A2001' && !context.readOnly
            ? this.connectedComponent<{ clear(): void; mayLeave(choice: boolean): boolean;
              configure(t: Transport, c: AuthorisedReadContext, l: CaseLocator, p: AssessmentPrompt): void }>('#a2001-first-answer')
            : undefined;
          answer?.configure(transport, context, { caseId: prompt.caseId, version: prompt.caseVersion }, prompt);
          this.connectedComponent<AssessmentResponseComponent>('#assessment-response')?.configure(transport, context, prompt,
            answer ? () => {
              if (sequence !== this.viewSequence || !answer.mayLeave(true)) return false;
              answer.clear();
              return true;
            } : undefined);
        }
        if (!locator) return;
        if (entry.kind === 'current') {
          if (this.visibleSection === 'home' && entry.statusLabel === '处理中'
            && (entry.phaseLabel === '尝试方案' || entry.phaseLabel === '回顾' || entry.phaseLabel === '维持')) {
            if (entry.phaseLabel === '维持') {
              const owner = createRequestOwner();
              this.homeRead = owner;
              this.setData({ maintenance: { kind: 'loading' } });
              void readMaintenance(transport, context, locator, owner.signal).then(maintenance => {
                if (owner.active && sequence === this.viewSequence && session === this.connectedContext) this.setData({ maintenance });
              });
              return;
            }
            void this.readHomePlan(transport, context, locator, sequence);
          }
          return;
        }
        if (entry.kind === 'detail' && !entry.focusUnderstanding) {
          if (entry.canCheckPriorAssessment) {
            this.connectedComponent<InitialAssessmentComponent>('#initial-assessment-start')?.configure(
              transport, context, locator, this.initialAssessmentChild,
            );
            this.connectedComponent<PriorAssessmentComponent>('#prior-assessment-start')?.configure(transport, context, locator);
          }
          this.connectedComponent<StatementComponent>('#initial-statement')?.configure(transport, context, locator, async (currentContext, currentCase, signal) => {
            if (sequence !== this.viewSequence || currentContext !== context
              || currentCase.caseId !== locator.caseId || currentCase.version !== locator.version) return false;
            const summary = await journey.readAuthorisedReturn(currentContext, currentCase, signal);
            return sequence === this.viewSequence && summary.kind === 'return-detail' && summary.initialStatementAllowed;
          });
          if (story) {
            this.scrollToStart();
            return;
          }
        }
        const understanding = this.connectedComponent<UnderstandingGoalComponent>('#understanding-goal');
        if (entry.kind === 'detail') understanding?.configure(transport, context, locator);
        if (entry.kind === 'detail' && entry.focusUnderstanding) {
          if (entry.focusRecheck) void understanding?.loadRecheckUnderstanding();
          else if (presented) void understanding?.loadPresentedUnderstanding(presented);
          return;
        }
        const pending = this.pendingPlan;
        this.pendingPlan = undefined;
        const referrals = this.connectedComponent<FamilyReviewComponent>('#family-referrals');
        const referralEntry = this.runtimeEntry;
        referrals?.configure(transport, context, locator);
        referrals?.bindSessionExpiry?.(() => {
          // An obsolete Case/render must not revoke a later trusted session.
          if (sequence !== this.viewSequence) return;
          this.expireClosureSession(context, referralEntry);
        });
        if (entry.kind === 'safety') return;
        if (canCloseCase) {
          this.closureLocator = locator;
          const runtimeEntry = this.runtimeEntry;
          this.connectedComponent<CaseClosureComponent>('#case-closure')?.configure(
            transport, context, locator, () => this.expireClosureSession(context, runtimeEntry),
          );
        }
        const contract = this.connectedComponent<PhoneContractComponent & PanelState>('#phone-contract');
        contract?.configure(transport, context, locator);
        this.connectedComponent<PhoneContractComponent>('#phone-contract-preparation')?.configure(transport, context, locator);
        if (entry.kind === 'detail' && entry.canReadAssessment) {
          this.connectedComponent<PhoneContractComponent>('#a2001-first-answer')?.configure(transport, context, locator);
        }
        this.connectedComponent<PhoneContractComponent>('#action-feedback')?.configure(transport, context, locator);
        const plan = this.connectedComponent<PlanComponent>('#caregiver-plan');
        if (pending?.locator.caseId === locator.caseId && pending.locator.version === locator.version) {
          plan?.configure(transport, context, locator, pending.taskId, pending.reviewTarget);
          if (plan) this.scrollToSection('#caregiver-plan');
        } else plan?.configure(transport, context, locator);
        const review = this.connectedComponent<FamilyReviewComponent & PanelState>('#family-review');
        review?.configure(transport, context, locator);
        // The components themselves own access decisions, including restricted sessions.
        this.setData({
          contractVisible: contract?.data?.view?.kind === 'ready',
          reviewVisible: review?.data?.view?.kind === 'ready',
        });
      });
    }, context, (section, visible) => {
      this.visibleSection = visible ? section : undefined;
    }, reason => {
      this.clearInitialAssessment();
      this.clearFreshConcern();
      this.forgetStatementReceipt();
      const previous = this.runtimeEntry;
      const host = currentFamilyEntryHost();
      if (reason === 'no-family' && previous?.kind === 'session' && previous.source === 'ordinary'
        && previous.context === session && host?.readFamilyEntry() === previous) {
        const { accountId, personId, bearerToken } = previous.context;
        const verified: EntryContext = { accountId, personId, bearerToken, dataReceiptEntry: 'NO_CURRENT_FAMILY' };
        const updated: FamilyEntryHandoff = { ...previous, context: verified };
        this.runtimeEntry = updated;
        this.receiptSubject = undefined;
        this.connectJourney(transport, verified);
        host.provideFamilyEntry(updated);
        this.setData({ sessionNotice: '已核对本人。当前没有关联的家庭。' });
        return;
      }
      const hostEntry = this.runtimeEntry;
      this.runtimeEntry = undefined;
      if (hostEntry) currentFamilyEntryHost()?.withdrawFamilyEntry(hostEntry);
      this.connectedContext = undefined;
      this.issuedSession = undefined;
      this.cancelSessionTimer();
      this.receiptSubject = undefined;
      this.setData({ mayLogOut: false, sessionNotice: '当前会话已失效，请重新进入。' });
      clearCaregiverPlanReceipt();
    }, transport && context ? { transport, expireSession: () => this.expireClosureSession(context, afterAdviceEntry) } : undefined);
    if (openedCase) void this.screen.open(openedCase);
    else void this.screen.refresh();
  },

  openProtectionObservations() {
    const context = this.connectedContext;
    const locator = this.protectionLocator;
    const transport = this.connectedTransport;
    if (!this.data.canReadProtection || !context?.familyId || context.readOnly || !locator || !transport || this.data.protection?.busy) return;
    if (this.protectionReader) return this.protectionReader.open();
    const sequence = this.viewSequence;
    const current = () => sequence === this.viewSequence && this.connectedContext === context && this.protectionLocator === locator;
    this.protectionReader = protectionSession(transport, context, locator,
      protection => { if (current()) this.setData({ protection }); },
      () => { if (current()) this.refreshEntry(); });
    return this.protectionReader.open();
  },

  editProtectionObservation(event: WechatMiniprogram.CustomEvent<{ value?: string }>) {
    const { index, field, code } = event.currentTarget.dataset;
    const value = code ?? event.detail.value;
    if (typeof value === 'string') this.protectionReader?.edit(index, field, value);
  },

  recordProtectionObservation(event: WechatMiniprogram.BaseEvent) {
    return this.protectionReader?.record(event.currentTarget.dataset.index);
  },

  selectProtectionObservation(event: WechatMiniprogram.BaseEvent) {
    const { index, position } = event.currentTarget.dataset;
    this.protectionReader?.select(index, position);
  },

  enterMaintenance() { return this.protectionReader?.enter(); },
  retryProtectionObservation() { return this.protectionReader?.retry(); },

  closeProtectionObservations() {
    this.protectionReader?.cancel();
    this.protectionReader = undefined;
    if (this.data.protection) this.setData({ protection: null });
  },

  async readHomePlan(transport: Transport, context: PlanningContext, locator: CaseLocator, sequence: number): Promise<void> {
    const slot = bindCaregiverPlanReceipt(context, locator);
    const receipt = slot.receipt;
    if (!receipt) return;
    const owner = createRequestOwner();
    this.homeRead = owner;
    const execution = await readExecutionTasks(transport, context, locator, receipt, owner.signal);
    if (!owner.active || sequence !== this.viewSequence || !slot.current || slot.receipt !== receipt || execution.kind !== 'tasks') return;
    const candidates = execution.items.filter(task => task.mayReport && task.state !== 'COMPLETED' && task.action.trim());
    const task = candidates.length === 1 ? candidates[0] : undefined;
    this.homePlan = { locator, ...(task && { taskId: task.id }) };
    const homeActionLabel = task ? '查看这个行动并记录反馈'
      : execution.planStatus === 'PAUSED' ? '查看已暂停的照护计划' : '查看照护计划与已有反馈';
    const latest = execution.recent[0];
    const reportLabel = latest && recordLabels[latest.state];
    this.setData({ entry: {
      ...this.data.entry,
      homeActionLabel,
      ...(task && {
        homeActionText: task.action,
        timing: task.triggerOrCadence,
        observation: task.observationMethod,
      }),
      ...(latest && reportLabel && {
        lastReport: { action: latest.action, label: reportLabel, time: latest.time },
      }),
    } });
  },

  // Keep the local panels mounted. Leaving a panel uses its own guarded close operation.
  minePanelChanged(event: WechatMiniprogram.CustomEvent<{ open: boolean }>): void {
    if (this.data.entry.kind !== 'mine') return;
    const panel: unknown = event.currentTarget.dataset.panel;
    if (panel !== 'rights' && panel !== 'consent' && panel !== 'history' && panel !== 'child') return;
    const current = this.data.minePanel;
    if (event.detail.open) {
      if (panel === current) return;
      this.mineReturn = current === 'rights' && (panel === 'history' || panel === 'consent') ? 'rights' : '';
      this.setData({ minePanel: panel }, this.scrollToStart);
    } else if (current === panel) {
      this.setData({ minePanel: this.mineReturn }, this.scrollToStart);
      this.mineReturn = '';
    }
  },

  scrollToStart(): void {
    if (typeof wx !== 'undefined') wx.pageScrollTo?.({ scrollTop: 0, duration: 0 });
  },

  closeMinePanel(): void {
    if (this.data.entry.kind !== 'mine') return;
    switch (this.data.minePanel) {
      case 'rights':
        this.connectedComponent<OwnSectionComponent & { back(): void }>('#parent-data-rights')?.back();
        break;
      case 'history':
        this.connectedComponent<CaseHistoryComponent & { closeHistory(): void }>('#case-history')?.closeHistory();
        break;
      case 'child': {
        const panel = this.connectedComponent<OwnSectionComponent & {
          data: { stage: string; nameStage: string }; closeProfile(): void;
        }>('#child-profile');
        if (panel && panel.data.stage !== 'submitting' && panel.data.nameStage !== 'saving') panel.closeProfile();
        break;
      }
      case 'consent':
        this.connectedComponent<GuardianConsentComponent & { closeConsent(): void }>('#guardian-consent')?.closeConsent();
        break;
      case 'followups':
        this.clearMyFollowups();
    }
  },

  async openMyFollowups(): Promise<void> {
    const context = this.connectedContext;
    const transport = this.connectedTransport;
    if (this.data.entry.kind !== 'mine' || !context?.familyId || !transport || this.followupOwner?.active) return;
    const runtimeEntry = this.runtimeEntry;
    const owner = createRequestOwner();
    this.followupOwner = owner;
    this.setData({ myFollowups: 'loading', minePanel: 'followups' }, this.scrollToStart);
    const current = await createJourney(transport).readAuthorisedCurrent(context, owner.signal);
    if (!owner.active || context !== this.connectedContext || this.data.entry.kind !== 'mine') return;
    if (current.kind !== 'current' || current.status === 'SAFETY_HOLD' || current.status === 'CLOSED') {
      this.followupOwner = undefined;
      this.setData({ myFollowups: 'unavailable' });
      return;
    }
    const locator = { caseId: current.caseId, version: current.version };
    const slot = bindCaregiverPlanReceipt(context, locator);
    const exact = slot.current && !!slot.receipt;
    this.myFollowupLocator = locator;
    this.setData({ myFollowups: 'ready', myFollowupPlanAvailable: exact }, () => {
      if (!owner.active || context !== this.connectedContext) return;
      this.followupOwner = undefined;
      const followups = this.connectedComponent<FollowupsComponent>('#my-followups');
      followups?.configure(transport, context, locator, exact ? slot : undefined, () => this.expireClosureSession(context, runtimeEntry));
      void followups?.openFollowups();
    });
  },

  clearMyFollowups(): void {
    this.followupOwner?.cancel();
    this.followupOwner = undefined;
    this.myFollowupLocator = undefined;
    this.connectedComponent<FollowupsComponent>('#my-followups')?.clear();
    if (this.data.myFollowups !== 'closed') {
      this.setData({ myFollowups: 'closed', myFollowupPlanAvailable: false, minePanel: '' }, this.scrollToStart);
    }
  },

  openMyFollowupPlan(event?: WechatMiniprogram.CustomEvent<{ reviewTarget?: ConfirmedReturnReviewTarget }>): void {
    const locator = this.myFollowupLocator;
    if (this.data.entry.kind !== 'mine' || !locator || !this.connectedContext?.familyId) return;
    const reviewTarget = event?.detail?.reviewTarget;
    if (!reviewTarget && !this.data.myFollowupPlanAvailable) return;
    if (reviewTarget && (this.connectedContext.readOnly || reviewTarget.caseEtag !== `"case-v${locator.version}"`)) return;
    this.pendingPlan = { locator, ...(reviewTarget ? { reviewTarget } : {}) };
    void this.screen?.open(locator);
  },

  returnToReviewSubject(event: WechatMiniprogram.CustomEvent<ReviewReturn>): Promise<void> | void {
    if (this.data.entry.kind !== 'detail' || this.data.entry.focusUnderstanding || !this.connectedContext?.familyId) return;
    const detail = event.detail;
    // Navigate on the tap. A late response must never reopen a chapter the parent has left.
    if (detail?.path === 'A5001') {
      const panel = this.connectedComponent<ReviewAllianceComponent>('#action-feedback');
      if (!panel) return;
      this.scrollToSection('#action-feedback');
      return panel.openReviewTarget(detail.target);
    }
    if (detail?.path === 'A5002' && this.data.contractVisible) {
      const panel = this.connectedComponent<ReviewContractComponent>('#phone-contract');
      if (!panel) return;
      this.scrollToSection('#phone-contract');
      return panel.openReviewContract(detail.contract);
    }
  },

  openContractSupervision(event: WechatMiniprogram.CustomEvent<ContractReviewTarget>): Promise<void> | void {
    if (this.data.entry.kind !== 'detail' || !this.connectedContext?.familyId || !this.data.contractVisible || !event.detail?.id) return;
    const panel = this.connectedComponent<ContractPreparationComponent>('#phone-contract-preparation');
    if (!panel) return;
    this.scrollToSection('#phone-contract-preparation');
    return panel.openContractSupervision(event.detail);
  },

  returnToActiveContract(event: WechatMiniprogram.CustomEvent<ContractReviewTarget>): Promise<void> | void {
    if (this.data.entry.kind !== 'detail' || !this.connectedContext?.familyId || !this.data.contractVisible || !event.detail?.id) return;
    const panel = this.connectedComponent<ReviewContractComponent>('#phone-contract');
    if (!panel) return;
    this.scrollToSection('#phone-contract');
    return panel.openReviewContract(event.detail);
  },

  returnToAlliance(): Promise<void> | void {
    if (this.data.entry.kind !== 'detail' || this.data.entry.focusUnderstanding || !this.connectedContext?.familyId) return;
    const panel = this.connectedComponent<ReviewAllianceComponent>('#action-feedback');
    if (!panel) return;
    this.scrollToSection('#action-feedback');
    return panel.openReviewTarget();
  },

  scrollToSection(selector: string): void {
    const chapter = selector === '#action-feedback' ? 'alliance'
      : selector === '#phone-contract' || selector === '#phone-contract-preparation' ? 'contract'
      : selector === '#caregiver-plan' ? 'plan' : '';
    const scroll = () => {
      if (typeof wx === 'undefined' || (chapter && this.data.chapter !== chapter)) return;
      if (chapter && selector !== '#phone-contract-preparation') wx.pageScrollTo?.({ scrollTop: 0, duration: 0 });
      else wx.pageScrollTo?.({ selector, duration: 0 });
    };
    if (!chapter) return scroll();
    if (this.data.entry.kind !== 'detail' || this.data.entry.focusUnderstanding || (chapter === 'contract' && !this.data.contractVisible)) return;
    this.setData({ chapter }, scroll);
  },

  configureOwnReceipts(): void {
    const context = this.connectedContext;
    const transport = this.connectedTransport;
    if (!this.data.entry.canReadOwnReceipts || !transport || !context || context.familyId !== undefined
      || context.readOnly || !context.dataReceiptEntry) return;
    const runtimeEntry = this.runtimeEntry;
    if (runtimeEntry !== currentFamilyEntryHost()?.readFamilyEntry()) return;
    this.connectedComponent<OwnReceiptsComponent>('#own-request-receipts')?.configure(
      createOwnReceiptReads(transport, context, () => this.expireClosureSession(context, runtimeEntry)),
    );
  },

  openDataRightsUnit(event: WechatMiniprogram.CustomEvent<{ unit: 'consent' | 'history' }>): void {
    if (this.data.entry.kind !== 'mine' || !this.connectedContext?.familyId) return;
    const unit = event.detail?.unit;
    if (unit !== 'consent' && unit !== 'history') return;
    const selector = unit === 'consent' ? '#guardian-consent' : '#case-history';
    if (unit === 'consent') void this.connectedComponent<GuardianConsentComponent>(selector)?.openConsent();
    else void this.connectedComponent<CaseHistoryComponent>(selector)?.loadHistory();
  },

  viewClosedRecord(event: WechatMiniprogram.CustomEvent<{ caseId: string; verifiedSubmission: boolean }>): void {
    if (!this.data.entry.canCloseCase || this.connectedContext?.familyId === undefined
      || this.connectedContext.readOnly || !this.closureLocator
      || event.detail?.caseId !== this.closureLocator.caseId) return;
    this.clearFreshConcern();
    this.closedRecord = event.detail.caseId;
    this.setData({ closureNotice: event.detail.verifiedSubmission
      ? '这件事的服务已结束。' : '这件事已结束，本次提交结果暂未核实。' });
    void this.screen?.select('mine');
  },

  familyConfirmed(event: WechatMiniprogram.CustomEvent<{ familyId: string }>): void {
    const session = this.connectedContext;
    const transport = this.connectedTransport;
    const familyId = event.detail?.familyId;
    if (!this.data.entry.canEstablishFamily || !transport || session?.familyId !== undefined
      || !session || session.readOnly || typeof familyId !== 'string' || !familyId) return;

    const context: FirstProblemContext = {
      accountId: session.accountId, personId: session.personId, bearerToken: session.bearerToken,
      familyId,
    };
    const entry = this.runtimeEntry;
    const host = currentFamilyEntryHost();
    if (entry?.kind === 'session') {
      if (entry.source !== 'ordinary' || entry.context !== session || host?.readFamilyEntry() !== entry) return;
      const updated = { ...entry, context };
      this.runtimeEntry = updated;
      this.connectJourney(transport, context);
      host.provideFamilyEntry(updated);
    } else this.connectJourney(transport, context);
  },

  openVerifiedCurrent(event: WechatMiniprogram.CustomEvent<CaseLocator>): void {
    const context = this.connectedContext;
    const locator = event.detail;
    if (!this.data.entry.canStartProblem || !context?.familyId || context.readOnly
      || typeof locator?.caseId !== 'string' || !locator.caseId || !Number.isSafeInteger(locator.version)) return;
    this.connectJourney(this.connectedTransport, context, locator);
  },

  childProfileCreated(event: WechatMiniprogram.CustomEvent<NewChildReceipt>): void {
    const context = this.connectedContext;
    const transport = this.connectedTransport;
    const member = event.detail;
    if (!transport || !context?.familyId || context.readOnly
      || this.data.entry.kind !== 'mine' || !this.data.entry.canCreateChildProfile
      || member?.familyId !== context.familyId || member.ageBand !== 'MINOR_14_17'
      || typeof member.personId !== 'string' || !member.personId || member.personId === context.personId) return;
    this.clearNewChildTarget();
    const target = { familyId: member.familyId, personId: member.personId, ageBand: member.ageBand };
    this.newChildReceipt = target;
    this.initialAssessmentChild = undefined;
    const owner = createRequestOwner();
    const original = this.lastIntake;
    this.childIntakeRead = owner;
    void createJourney(transport).readAuthorisedCurrent(context, owner.signal, true).then(current => {
      if (!owner.active || this.connectedContext !== context || this.childIntakeRead !== owner
        || this.newChildReceipt !== target || !original || original !== this.lastIntake
        || !matchesIntake(current, original)) return;
      this.setData({ returnToIntake: 'ready' });
      const child = { caseId: original.caseId, targetPersonId: target.personId };
      this.initialAssessmentChild = child;
      this.connectedComponent<InitialAssessmentComponent>('#initial-assessment-start')?.rememberNewChild(child);
    });
    this.setData({ entry: {
      ...this.data.entry,
      canInviteNewChild: true,
      canConfirmNewChildBinding: true,
    } }, () => {
      if (this.newChildReceipt !== target || this.connectedContext !== context) return;
      const entry = this.runtimeEntry;
      const invite = this.connectedComponent<ParentInviteComponent>('#parent-invite');
      invite?.configure(transport, context, target);
      invite?.bindSessionExpiry?.(() => this.expireClosureSession(context, entry));
      this.connectedComponent<BindingConfirmationComponent>('#binding-confirmation')?.configure(transport, context, {
        familyId: target.familyId, personId: target.personId, label: '刚刚为其建档的这位孩子',
      });
    });
  },

  canLeaveChildProfile(): boolean {
    const profile = this.connectedComponent<OwnSectionComponent & {
      data: { stage: string; nameStage: string; draftName: string };
    }>('#child-profile')?.data;
    const invite = this.connectedComponent<ParentInviteComponent & { data: { stage: string } }>('#parent-invite')?.data;
    const pairing = this.connectedComponent<BindingConfirmationComponent & { data: { stage: string } }>('#binding-confirmation')?.data;
    return profile?.stage === 'created' && profile.draftName === ''
      && ['closed', 'recorded', 'unavailable'].includes(profile.nameStage)
      && !['submitting', 'unconfirmed', 'retry'].includes(invite?.stage ?? '')
      && !['review', 'submitting', 'unconfirmed', 'retry'].includes(pairing?.stage ?? '');
  },

  async returnToProblem(): Promise<void> {
    const context = this.connectedContext;
    const transport = this.connectedTransport;
    const original = this.lastIntake;
    const target = this.newChildReceipt;
    if (!context?.familyId || context.readOnly || !transport || !original || !target
      || this.data.entry.kind !== 'mine' || this.data.minePanel !== 'child'
      || !['ready', 'busy'].includes(this.data.returnToIntake)) return;
    if (!this.canLeaveChildProfile()) {
      this.setData({ returnToIntake: 'busy' });
      return;
    }
    this.childIntakeRead?.cancel();
    const owner = createRequestOwner();
    this.childIntakeRead = owner;
    this.setData({ returnToIntake: 'checking' });
    const current = await createJourney(transport).readAuthorisedCurrent(context, owner.signal, true);
    if (!owner.active || this.connectedContext !== context || this.newChildReceipt !== target
      || original !== this.lastIntake || this.data.minePanel !== 'child') return;
    if (!this.canLeaveChildProfile()) {
      this.setData({ returnToIntake: 'busy' });
      return;
    }
    if (!matchesIntake(current, original)) {
      this.clearInitialAssessment();
      this.clearFreshConcern();
      this.closeMinePanel();
      if (current.kind === 'session-unavailable' || (current.kind === 'current' && current.status === 'SAFETY_HOLD')) {
        void this.screen?.select('home');
      } else {
        this.setData({ intakeChanged: true });
      }
      return;
    }
    this.openingIntake = original;
    await this.screen?.open(original);
  },

  clearFreshConcern(): void {
    this.lastIntake = undefined;
    const context = this.connectedContext;
    if (context?.familyId) forgetFreshInitialStatement(context);
    this.lastConfirmedCase = undefined;
  },

  clearInitialAssessment(): void {
    this.childIntakeRead?.cancel();
    this.childIntakeRead = undefined;
    this.initialAssessmentChild = undefined;
    this.connectedComponent<InitialAssessmentComponent>('#initial-assessment-start')?.clear();
  },

  clearNewChildTarget(): void {
    this.childIntakeRead?.cancel();
    if (this.data.returnToIntake) this.setData({ returnToIntake: '' });
    this.newChildReceipt = undefined;
    this.connectedComponent<ParentInviteComponent>('#parent-invite')?.clear();
    this.connectedComponent<BindingConfirmationComponent>('#binding-confirmation')?.clear();
  },

  childProfileCleared(): void {
    if (this.newChildReceipt) this.clearInitialAssessment();
    this.clearNewChildTarget();
    if (this.data.entry.canInviteNewChild || this.data.entry.canConfirmNewChildBinding) {
      const { canInviteNewChild, canConfirmNewChildBinding, ...entry } = this.data.entry;
      this.setData({ entry });
    }
  },

  onShareAppMessage(event: WechatMiniprogram.Page.IShareAppMessageOption): ParentInviteShareContent {
    if (this.newChildReceipt && this.data.entry.kind === 'mine' && this.data.entry.canInviteNewChild) {
      return this.connectedComponent<ParentInviteComponent>('#parent-invite')?.shareInvitation(event) ?? neutralShareCard;
    }
    return neutralShareCard;
  },

  connectedComponent<Child extends { configure: Function; clear: Function }>(id: string): Child | undefined {
    const component: unknown = this.selectComponent(id);
    if (component && typeof component === 'object' && 'configure' in component && 'clear' in component
      && typeof component.configure === 'function' && typeof component.clear === 'function') {
      return component as Child;
    }
    return undefined;
  },

  onHide(): void {
    this.homeRead?.cancel();
    this.closeProtectionObservations();
    this.protectionLocator = undefined;
    this.closeSavedSummary();
    this.setData({ maintenance: null, canReadProtection: false });
    this.connectedComponent<ActiveReentryComponent>('#active-child-reentry')?.clear();
    this.connectedComponent<OwnReceiptsComponent>('#own-request-receipts')?.clear();
    this.clearInitialAssessment();
    this.clearFreshConcern();
    this.viewSequence++;
    this.loginOwner?.cancel();
    this.loginOwner = undefined;
    this.loginOffer = undefined;
    this.pendingSignIn = undefined;
    this.cancelSessionTimer();
    this.setData({ wechatEntry: 'idle' });
    this.pendingPlan = undefined;
    this.closedRecord = undefined;
    this.setData({ closureNotice: '' });
    this.screen?.clear();
  },

  onUnload(): void {
    this.stopWatchingEntry?.();
    this.stopWatchingEntry = undefined;
    this.runtimeRead++;
    this.onHide();
    this.issuedSession = undefined;
    this.childEntry = undefined;
  },

  selectSection(event: WechatMiniprogram.BaseEvent): void {
    const section: unknown = event.currentTarget.dataset.section;
    if (section === 'home' || section === 'progress' || section === 'mine') {
      this.pendingPlan = undefined;
      this.closedRecord = undefined;
      this.setData({ closureNotice: '' }, this.scrollToStart);
      void this.screen?.select(section);
    }
  },

  returnCurrentProblem(): void {
    this.closedRecord = undefined;
    this.setData({ closureNotice: '' });
    void this.screen?.select('progress');
  },

  goBack(): void {
    void this.screen?.back();
  },

  refreshEntry(): void {
    if (this.data.entry.canEstablishFamily) {
      const establishment = this.connectedComponent<EstablishmentComponent>('#family-establishment');
      if (establishment) {
        void establishment.refreshFamily();
        return;
      }
    }
    if (this.data.entry.canStartProblem) {
      const firstProblem = this.connectedComponent<FirstProblemComponent>('#first-problem');
      if (firstProblem) {
        void firstProblem.refresh();
        return;
      }
    }
    void this.screen?.refresh();
  },

  readAssessment(): void {
    const answer = this.connectedComponent<PhoneContractComponent & { mayLeave(): boolean }>('#a2001-first-answer');
    if (answer && !answer.mayLeave()) return;
    void this.screen?.readAssessment();
  },

  readAfterAdvice(): void {
    if (this.data.chapter || this.data.entry.kind !== 'detail' || !this.data.entry.canCheckAfterAdvice) return;
    const answer = this.connectedComponent<PhoneContractComponent & { mayLeave(): boolean }>('#a2001-first-answer');
    if (answer && !answer.mayLeave()) return;
    void this.screen?.readAfterAdvice();
  },
  chooseAfterAdvice(): void { void this.screen?.chooseAfterAdvice(); },
  confirmAfterAdvice(): void { void this.screen?.confirmAfterAdvice(); },

  assessmentHome(): void {
    void this.screen?.select('home');
  },

  continueAssessment(): void {
    void this.screen?.continueAssessment();
  },

  assessmentProgress(): void {
    void this.screen?.returnToProgress();
  },

  async openSavedSummary(): Promise<void> {
    if (!this.screen || this.data.chapter || this.data.entry.kind !== 'detail' || !this.data.entry.canCheckSummary) return;
    this.summaryOwner?.cancel();
    const owner = createRequestOwner();
    this.summaryOwner = owner;
    this.setData({ savedSummary: { kind: 'loading' } });
    const result = await this.screen.readSavedSummary(owner.signal);
    if (!owner.active || !result) return;
    this.summaryOwner = undefined;
    if (result.kind !== 'saved-summary') {
      this.setData({ savedSummary: { kind: 'unavailable', notice: '暂时无法查看方案总结。' } });
      return;
    }
    this.setData({ savedSummary: { kind: 'document', document: result.document } });
  },

  closeSavedSummary(): void {
    this.summaryOwner?.cancel();
    this.summaryOwner = undefined;
    if (this.data.savedSummary) this.setData({ savedSummary: null });
  },

  async openAssessmentUnderstanding(): Promise<void> {
    if (await this.screen?.openAssessmentUnderstanding() === 'unavailable') {
      this.setData({ 'entry.canOpenUnderstanding': false });
      wx.showToast({ title: '当前没有可核对的理解，请重新查看进展。', icon: 'none' });
    }
  },

  openPreviousRelationship(): void {
    if(this.data.chapter||this.data.entry.kind!=='detail'||!this.data.entry.canLocatePrevious)return;
    const answer=this.connectedComponent<PhoneContractComponent & { mayLeave():boolean }>('#a2001-first-answer');
    if(answer&&!answer.mayLeave())return;
    void this.screen?.openPreviousRelationship();
  },
  openRecheckUnderstanding(): void {
    if(this.data.chapter||this.data.entry.kind!=='detail'||!this.data.entry.canCheckRecheck)return;
    const answer=this.connectedComponent<PhoneContractComponent & { mayLeave():boolean }>('#a2001-first-answer');
    if(answer&&!answer.mayLeave())return;
    void this.screen?.openRecheckUnderstanding();
  },
  openAssessmentCorrection(): void {
    void this.screen?.openAssessmentCorrection();
  },

  openCurrent(): void {
    this.pendingPlan = this.homePlan;
    void this.screen?.open();
  },
});
