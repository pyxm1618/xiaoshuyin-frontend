import { createEntryScreen } from '../../apps/miniprogram/pages/family-entry/entry-screen';
import { caseId, overview, scenario, testReadContext } from './fixtures.mjs';
import { assessmentResponses } from './assessment-fixtures.mjs';
import entryWxml from '../../apps/miniprogram/pages/family-entry/index.wxml' with { type: 'text' };

// Only this offline replay interprets a small subset of the trusted, bundled WXML.
// The native build renders that same template directly in WeChat.
const template = new DOMParser().parseFromString(entryWxml, 'text/html').body;
const screenRoot = document.querySelector('main');

function readExpression(entry, expression) {
  return Function('entry', 'return (' + expression + ')')(entry);
}

function showTemplate(source, parent, entry, actions) {
  let branchMatched = false;
  for (const child of source.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      parent.append(document.createTextNode(child.textContent.replace(/\{\{(.+?)\}\}/g,
        (_, expression) => readExpression(entry, expression) ?? '')));
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const condition = child.getAttribute('wx:if');
    const alternative = child.getAttribute('wx:elif');
    if (condition) {
      branchMatched = Boolean(readExpression(entry, condition.slice(2, -2)));
      if (!branchMatched) continue;
    } else if (alternative) {
      if (branchMatched) continue;
      branchMatched = Boolean(readExpression(entry, alternative.slice(2, -2)));
      if (!branchMatched) continue;
    } else if (child.hasAttribute('wx:else') && branchMatched) continue;
    if (child.localName === 'block') {
      showTemplate(child, parent, entry, actions);
      continue;
    }
    const element = document.createElement(child.localName === 'view' ? 'div' : child.localName);
    element.className = child.className;
    const action = child.getAttribute('bindtap');
    if (action) element.addEventListener('click', actions[action]);
    showTemplate(child, element, entry, actions);
    parent.append(element);
  }
}

let screen;

function selectScenario(value) {
  screen?.clear();
  const overrides = {
    assessment: assessmentResponses,
    'no-current': { '/api/v1/cases': [200, { items: [] }] },
    'hidden-detail': { ['/api/v1/cases/' + caseId]: [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }] },
  };
  const { journey } = scenario(overrides[value]);
  const authorisation = value === 'public' ? undefined : { ...testReadContext, ...(value === 'assessment' ? { assessmentRead: true } : {}) };
  screen = createEntryScreen(journey, entry => {
    screenRoot.replaceChildren();
    showTemplate(template, screenRoot, entry, {
      refreshEntry: () => screen.refresh(),
      goBack: () => screen.back(),
      openCurrent: () => screen.open(),
      readAssessment: () => screen.readAssessment(),
    });
  }, authorisation);
  void screen.refresh();
}

const picker = document.querySelector('select');
picker.addEventListener('change', () => selectScenario(picker.value));
selectScenario('public');
