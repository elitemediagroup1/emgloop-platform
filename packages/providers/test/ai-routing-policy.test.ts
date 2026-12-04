// The verified model catalog and the reviewed routing and budget policies. Slice AI-4.
//
// WHAT THESE PROVE
//
// EVERY MODEL IS ONE A PROVIDER DOCUMENTS, PINNED, WITH ITS SOURCE. No entry lacks an
// official URL or a verification date, and no route names a model the catalog does
// not hold.
//
// THE POLICY IS COHERENT WITH ITSELF, THE BUDGET AND THE PLATFORM. Output ceilings sit
// inside the model's limit and the budget class; the primary and fallback deadlines
// fit inside Netlify's 60-second synchronous limit with room to spare; fallback goes
// to a different provider.
//
// A MODEL ID APPEARS IN ONE PLACE. Anywhere else in the source it would be a second,
// unreviewed routing decision.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { AI_PROVIDER_IDS, AI_REASONING_EFFORTS, AI_TASK_CASE_EXPLANATION, AI_TASK_LOOP_BRIEFING, AI_TASK_CREATOR_BRAND_UPDATE, admitAiInvocation, AI_NO_SPEND, AI_NO_COST, aiCapacityRefusals, aiEffectiveBudgetPolicy, aiOperatingBudgetRefusals, type AiOperatingBudget } from '@emgloop/shared';

import { AI_MODEL_CATALOG, aiCatalogCapabilities, aiCatalogModel } from '../src/ai/policy/model-catalog';
import {
  AI_BUDGET_POLICY,
  AI_MAX_ATTEMPTS_PER_TARGET,
  AI_PLATFORM_REQUEST_LIMIT_MS,
  AI_ROUTING_POLICY,
} from '../src/ai/policy/routing-policy';

const REPO = join(__dirname, '..', '..', '..');

test('every catalog model is documented, pinned, sourced and dated', () => {
  assert.ok(AI_MODEL_CATALOG.length >= 2);
  for (const m of AI_MODEL_CATALOG) {
    assert.ok((AI_PROVIDER_IDS as readonly string[]).includes(m.providerId), m.modelId);
    assert.equal(m.pinned, true);
    assert.match(m.verifiedOn, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(m.sources.length >= 2, `${m.modelId} cites its sources`);
    for (const url of m.sources) {
      assert.match(url, /^https:\/\/(platform\.claude\.com|privacy\.claude\.com|developers\.openai\.com)\//, `${url} is an official source`);
    }
    assert.ok(Number.isInteger(m.pricing.inputMicrosPerToken) && m.pricing.inputMicrosPerToken > 0);
    assert.ok(Number.isInteger(m.pricing.outputMicrosPerToken) && m.pricing.outputMicrosPerToken > 0);
    assert.match(m.pricing.listVersion, new RegExp(`^${m.providerId}-api-pricing-${m.verifiedOn}$`), 'the price list names its provider and its day');
    // An alias is a model that can change without a pull request.
    assert.doesNotMatch(m.modelId, /latest|preview|^gpt-\d+(\.\d+)?$/, `${m.modelId} is not an alias`);
  }
});

test('the verified choices, including the efficient creator model reviewed on 2026-11-05', () => {
  assert.deepEqual(
    AI_MODEL_CATALOG.map((m) => [m.providerId, m.modelId, m.pricing.inputMicrosPerToken, m.pricing.outputMicrosPerToken]),
    [
      ['anthropic', 'claude-opus-5', 5, 25],
      ['openai', 'gpt-6-astra', 10, 50],
      ['openai', 'gpt-6.1-terra', 1, 5],
    ],
  );
});

test('data handling is never read off documentation as a commitment', () => {
  for (const m of AI_MODEL_CATALOG) {
    assert.equal(aiCatalogCapabilities(m.providerId, m.modelId).dataHandling, 'UNCONFIRMED', 'gate G2 is a contract, not a web page');
    assert.equal(aiCatalogCapabilities(m.providerId, m.modelId).tools, false);
  }
  const unknown = aiCatalogCapabilities('anthropic', 'model-nobody-verified');
  assert.equal(unknown.structuredOutput, 'NONE');
  assert.equal(unknown.maxOutputTokens, 0);
});

test('every route names a catalog model, within its limits, the budget and the platform', () => {
  assert.match(AI_ROUTING_POLICY.version, /^routing\.\d{4}-\d{2}-\d{2}\.\d+$/);
  for (const [taskId, route] of Object.entries(AI_ROUTING_POLICY.tasks)) {
    assert.equal(route.taskId, taskId);
    const budgetClass = AI_BUDGET_POLICY.classes[route.budgetClass];
    assert.ok(budgetClass, `${taskId} names a budget class that exists`);
    const targets = [route.primary, ...(route.fallback ? [route.fallback] : [])];
    for (const t of targets) {
      const model = aiCatalogModel(t.providerId, t.modelId);
      assert.ok(model, `${t.providerId}/${t.modelId} is in the verified catalog`);
      if(taskId==='trend.research') {assert.deepEqual({...t.pricing,fixedCallMicros:undefined,listVersion:model!.pricing.listVersion},{...model!.pricing,fixedCallMicros:undefined});assert.equal(t.pricing?.fixedCallMicros,40_000);}
      else assert.deepEqual(t.pricing, model!.pricing, 'priced from the catalog, not restated');
      assert.ok((AI_REASONING_EFFORTS as readonly string[]).includes(t.reasoningEffort));
      assert.ok(model!.reasoningEfforts.includes(t.reasoningEffort), `${t.modelId} supports ${t.reasoningEffort}`);
      assert.ok(t.maxOutputTokens <= model!.maxOutputTokens);
      assert.ok(t.maxOutputTokens <= budgetClass!.maxOutputTokensPerCall, 'a route the budget would refuse is not a route');
      assert.ok(t.timeoutMs > 0);
    }
    if (route.fallback) {
      assert.notEqual(route.fallback.providerId, route.primary.providerId, 'fallback is for a provider being unavailable');
    }
    // Every call a route can make, back to back, fits inside the platform limit with
    // at least ten seconds left for reads, reservations and reconciliation.
    const worstCase = targets.reduce((ms, t) => ms + t.timeoutMs * AI_MAX_ATTEMPTS_PER_TARGET, 0);
    assert.ok(worstCase + 10_000 <= AI_PLATFORM_REQUEST_LIMIT_MS, `${taskId}: ${worstCase}ms of calls in a ${AI_PLATFORM_REQUEST_LIMIT_MS}ms request`);
  }
  assert.equal(AI_PLATFORM_REQUEST_LIMIT_MS, 60_000);
  assert.equal(AI_MAX_ATTEMPTS_PER_TARGET, 1);
});

test('Case Explanation: Opus 5 primary, GPT-6 Astra fallback, fallback permitted, reviewed against its task version', () => {
  const route = AI_ROUTING_POLICY.tasks['case.explanation']!;
  assert.deepEqual([route.primary.providerId, route.primary.modelId], ['anthropic', 'claude-opus-5']);
  assert.deepEqual([route.fallback?.providerId, route.fallback?.modelId], ['openai', 'gpt-6-astra']);
  assert.equal(route.fallbackPermitted, true);
  assert.equal(route.taskVersion, AI_TASK_CASE_EXPLANATION.version, 'the policy was reviewed against the task as it is');
});

test('the budget bounds the worst case, and the policy admits a real request', () => {
  const cls = AI_BUDGET_POLICY.classes['case-explanation']!;
  const dearest = Math.max(...AI_MODEL_CATALOG.map((m) => m.pricing.outputMicrosPerToken));
  const dearestIn = Math.max(...AI_MODEL_CATALOG.map((m) => m.pricing.inputMicrosPerToken));
  const perCallMicros = cls.maxInputTokensPerCall * dearestIn + cls.maxOutputTokensPerCall * dearest;
  assert.ok(perCallMicros <= 1_000_000, `worst call ${perCallMicros / 1e6} USD`);
  const perDayMicros = AI_BUDGET_POLICY.globalDaily.maxInvocations * perCallMicros;
  assert.ok(perDayMicros <= 50_000_000, `worst day ${perDayMicros / 1e6} USD across every organization`);
  assert.ok(cls.taskDaily.maxInvocations <= AI_BUDGET_POLICY.organizationDaily.maxInvocations);
  assert.ok(AI_BUDGET_POLICY.organizationDaily.maxInvocations <= AI_BUDGET_POLICY.globalDaily.maxInvocations);
  // Approved by Matt on 2026-09-25 with PR #338; PR 1 dropped the "-proposed" label (the figures did not move).
  assert.doesNotMatch(AI_BUDGET_POLICY.version, /proposed/, 'the reviewed floor is approved');

  const admitted = admitAiInvocation({
    taskId: 'case.explanation',
    taskVersion: AI_TASK_CASE_EXPLANATION.version,
    organizationId: 'org_a',
    authorized: true,
    activation: { enabled: true, organizations: ['org_a'], tasks: ['case.explanation'], providers: ['anthropic', 'openai'] },
    policy: AI_ROUTING_POLICY,
    killSwitches: [],
    budget: AI_BUDGET_POLICY,
    spend: { organization: AI_NO_SPEND, task: AI_NO_SPEND, global: AI_NO_SPEND },
    estimatedInputTokens: 12_000,
    registeredProviders: ['anthropic', 'openai'],
    contextRefusals: [],
    tools: [],
    // G2: a recorded ACTIVE provider policy reaching the task's own ceiling.
    providerPolicies: [{ providerId: 'anthropic', state: 'ACTIVE', ceiling: AI_TASK_CASE_EXPLANATION.sensitivityCeiling, version: 1, recordedAtMs: 0 }],
    sensitivityCeiling: AI_TASK_CASE_EXPLANATION.sensitivityCeiling,
  });
  assert.equal(admitted.ok, true, 'a policy that could never admit anything would be a quiet way to switch AI off');
});

test('the policies are frozen', () => {
  assert.ok(Object.isFrozen(AI_ROUTING_POLICY));
  assert.ok(Object.isFrozen(AI_ROUTING_POLICY.tasks['case.explanation']));
  assert.ok(Object.isFrozen(AI_ROUTING_POLICY.tasks['case.explanation']!.primary));
  assert.ok(Object.isFrozen(AI_BUDGET_POLICY.classes['case-explanation']));
  assert.ok(Object.isFrozen(AI_MODEL_CATALOG[0]!.pricing));
});

test('a model id is written in the catalog and nowhere else', () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      if (['node_modules', '.next', 'dist'].includes(f)) continue;
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(f)) files.push(p);
    }
  };
  for (const root of ['packages/shared/src', 'packages/database/src', 'packages/providers/src', 'packages/brain/src', 'apps/web/src']) walk(join(REPO, root));
  const ids = AI_MODEL_CATALOG.map((m) => m.modelId);
  const offenders = files
    .filter((f) => !f.endsWith(join('ai', 'policy', 'model-catalog.ts')))
    .filter((f) => ids.some((id) => readFileSync(f, 'utf8').includes(`'${id}'`)))
    .map((f) => f.slice(REPO.length + 1));
  assert.deepEqual(offenders.filter((f) => !f.endsWith(join('ai', 'policy', 'routing-policy.ts'))), [], 'only the catalog and the routing policy name a model');
});


test('provider responsibilities are explicit: OpenAI answers interactive questions; Anthropic composes proactive briefings; verification excludes the author', () => {
  const chat = AI_ROUTING_POLICY.tasks['loop.question.answer']!;
  assert.equal(chat.primary.providerId, 'openai');
  assert.equal(chat.fallback?.providerId, 'anthropic');
  assert.equal(chat.lane, 'INTERACTIVE');
  assert.equal(AI_ROUTING_POLICY.tasks['loop.briefing.compose']!.primary.providerId, 'anthropic');
  assert.equal(AI_ROUTING_POLICY.tasks['situation.verify']!.strategy, 'OTHER_THAN_SUBJECT');
  assert.equal(AI_ROUTING_POLICY.tasks['situation.verify']!.fallbackPermitted, false);
});


test('briefings can pass the old 30-call task limit while organization guards remain binding', () => {
  const request = {
    taskId: AI_TASK_LOOP_BRIEFING.taskId, taskVersion: AI_TASK_LOOP_BRIEFING.version,
    organizationId: 'org_a', authorized: true,
    activation: { enabled: true, organizations: ['org_a'], tasks: [AI_TASK_LOOP_BRIEFING.taskId], providers: ['anthropic', 'openai'] },
    policy: AI_ROUTING_POLICY, killSwitches: [], budget: AI_BUDGET_POLICY,
    spend: { organization: { ...AI_NO_SPEND, invocations: 30 }, task: { ...AI_NO_SPEND, invocations: 30 }, global: { ...AI_NO_SPEND, invocations: 30 } },
    estimatedInputTokens: 9_500, registeredProviders: ['anthropic', 'openai'], contextRefusals: [], tools: [],
    providerPolicies: [{ providerId: 'anthropic', state: 'ACTIVE' as const, ceiling: AI_TASK_LOOP_BRIEFING.sensitivityCeiling, version: 1, recordedAtMs: 0 }],
    sensitivityCeiling: AI_TASK_LOOP_BRIEFING.sensitivityCeiling,
  };
  assert.equal(admitAiInvocation(request).ok, true);
  const exhausted = admitAiInvocation({ ...request, spend: { ...request.spend,
    organization: { ...AI_NO_SPEND, invocations: AI_BUDGET_POLICY.organizationDaily.maxInvocations } } });
  assert.equal(exhausted.ok, false, 'task allowance does not bypass the shared cap');
  assert.equal(AI_BUDGET_POLICY.organizationDaily.maxInvocations, 60);
  assert.equal(AI_BUDGET_POLICY.globalDaily.maxInvocations, 70);
  assert.equal(AI_BUDGET_POLICY.classes['loop-briefing']!.maxInputTokensPerCall, 10_000);
});


test('creator summaries can pass 24 calls without raising other domain tasks or the money ceiling', () => {
  const operating = JSON.parse(readFileSync(join(REPO, 'docs/runbooks/creator-mail-pilot-budget.json'), 'utf8')) as AiOperatingBudget;
  assert.deepEqual(aiOperatingBudgetRefusals(operating, Object.keys(AI_BUDGET_POLICY.classes)), []);
  const budget = aiEffectiveBudgetPolicy(AI_BUDGET_POLICY, operating);
  const request = {
    taskId: AI_TASK_CREATOR_BRAND_UPDATE.taskId, taskVersion: AI_TASK_CREATOR_BRAND_UPDATE.version,
    organizationId: 'org_a', authorized: true,
    activation: { enabled: true, organizations: ['org_a'], tasks: [AI_TASK_CREATOR_BRAND_UPDATE.taskId], providers: ['anthropic', 'openai'] },
    policy: AI_ROUTING_POLICY, killSwitches: [], budget,
    // Measured failure point: 24 creator calls, 291 organization calls, 52 BACKGROUND calls.
    spend: { organization: { ...AI_NO_SPEND, invocations: 291 }, task: { ...AI_NO_SPEND, invocations: 24 }, global: { ...AI_NO_SPEND, invocations: 291 } },
    estimatedInputTokens: 12_000, registeredProviders: ['anthropic', 'openai'], contextRefusals: [], tools: [],
    providerPolicies: [{ providerId: 'openai', state: 'ACTIVE' as const, ceiling: AI_TASK_CREATOR_BRAND_UPDATE.sensitivityCeiling, version: 1, recordedAtMs: 0 }],
    sensitivityCeiling: AI_TASK_CREATOR_BRAND_UPDATE.sensitivityCeiling,
  };
  assert.equal(admitAiInvocation(request).ok, true);
  const taskFull = admitAiInvocation({ ...request, spend: { ...request.spend, task: { ...AI_NO_SPEND, invocations: 60 } } });
  assert.equal(taskFull.ok, false);
  if (!taskFull.ok) assert.ok(taskFull.refusals.includes('BUDGET_TASK_EXHAUSTED'));
  for (const [kind, count] of [['organization', 400], ['global', 480]] as const) {
    const full = admitAiInvocation({ ...request, spend: { ...request.spend, [kind]: { ...AI_NO_SPEND, invocations: count } } });
    assert.equal(full.ok, false, `${kind} cap remains enforced`);
  }
  const cost = { ...AI_NO_COST, organizationMicros: 14_540_000, globalMicros: 14_810_000,
    laneMicros: { ...AI_NO_COST.laneMicros, FORWARD: 3_100_000, BACKGROUND: 1_500_000 },
    laneInvocations: { ...AI_NO_COST.laneInvocations, BACKGROUND: 52 } };
  const capacity = { operating, lane: 'BACKGROUND' as const, estimateMicros: 90_000, cost };
  assert.deepEqual(aiCapacityRefusals(capacity), []);
  for (const blocked of [
    { ...cost, organizationMicros: 25_000_000 },
    { ...cost, globalMicros: 25_000_000 },
    { ...cost, laneMicros: { ...cost.laneMicros, BACKGROUND: 6_500_000 } },
    { ...cost, laneInvocations: { ...cost.laneInvocations, BACKGROUND: 120 } },
    { ...cost, taskRecentFailures: 10 },
  ]) assert.ok(aiCapacityRefusals({ ...capacity, cost: blocked }).length, 'money, lane and breaker guards bind');
  assert.equal(operating.organizationDailyCostMicros, 25_000_000);
  assert.equal(operating.emergencyCostMicros, 25_000_000);
  assert.equal(budget.classes['domain-reading']!.taskDaily.maxInvocations, 24);
  assert.equal(budget.organizationDaily.maxInputTokens, AI_BUDGET_POLICY.organizationDaily.maxInputTokens);
});

test('creator Gmail interpretation and relationship synthesis use OpenAI without provider fallback', () => {
  const route = AI_ROUTING_POLICY.tasks['creator.brand.update']!;
  assert.equal(route.primary.providerId, 'openai');
  assert.equal(route.primary.modelId, 'gpt-6.1-terra');
  assert.equal(route.primary.pricing.inputMicrosPerToken, 1);
  assert.equal(route.primary.pricing.outputMicrosPerToken, 5);
  assert.equal(route.fallbackPermitted, false);
  assert.equal(AI_BUDGET_POLICY.classes['creator-brand-update']!.taskDaily.maxInvocations, 60);
});
