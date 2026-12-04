# Public trend research

The US Google feed discovers search topics. `trend.research` is a separate public-evidence task that uses OpenAI Responses hosted web search to explain a concrete current event and its plausible relationship to attention. This is inference, not proven search causation, TikTok momentum, a virality forecast, or a creator recommendation.

Only authorized internal staff can read the research endpoint. Opening the dashboard registers the organization for 30 days of scheduled research. Every sweep rechecks the sponsoring user's IAM and the task/provider/organization activation, recorded provider policy, kill switches and budgets. Source topic text is untrusted. No creator audience information, messages or other private organizational content is sent to search.

The scheduler posts to the application using server-only `TREND_RESEARCH_CRON_SECRET`. `OPENAI_API_KEY` remains in the existing AI environment boundary. Add `trend.research` to production `LOOP_AI_TASKS` to commission it. Missing credentials, activation, permissions or budget yield a visible paused/unavailable state and no fabricated brief.

Up to four topics per organization every ten minutes; at most four hosted search calls per model invocation; 35-second model deadline. Successful briefs cache for six hours. Failed topics rotate behind unattempted topics. Internal subscription IDs, locks and cached output are tenant-scoped in a separate Netlify Blobs store, not the shared public observation archive. The existing ledger reserves and reconciles model usage; the task route conservatively charges $0.04 per invocation for hosted search even when fewer calls occur, in addition to model tokens. No organization/global operating caps are raised. Search context is reserved as an extra 32,000 input tokens; actual provider token usage is reconciled normally.

References verified 2026-12-04:
- https://developers.openai.com/api/docs/guides/tools-web-search
- https://developers.openai.com/api/docs/models/gpt-6.1-terra
- https://developers.openai.com/api/docs/pricing ($10/1,000 hosted search calls, plus search content tokens)

Only URLs present in actual search source metadata or URL citation annotations are accepted, with public HTTPS links rendered beside each brief. This verifies retrieval provenance, not the truth of the underlying article or semantic entailment of every sentence. Confidence is limited to LOW/MEDIUM and uncertainty is mandatory. Full historical replay continues to use raw timestamped observations; current cached research is not injected into historical scores.
