# Automated external signal radar

The radar is shared external-intelligence infrastructure. Creator Hub consumes it; public collection never stores creator account data. Internal staff use Operations → Trend Intelligence. Administrators additionally see authorized Creator Hub audience context and the existing manual replay tool.

## Active source adapters

- Google Trending Now RSS: United States only; ten-minute collection. Preserve reported volume strings as approximate buckets. Feed order is a position, not a growth rate or measured view count.
- Wikimedia global English-language collection is disabled: its current adapter cannot establish US-specific interest. Archived international and unknown-geography observations are excluded before grouping, graphing and counting. Additional sources must establish US geography before joining this radar.

Official references: https://support.google.com/trends/answer/3076011 and https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/examples/project-metrics.html

Netlify's production-only scheduled function archives public feed snapshots using Netlify Blobs. Source calls have timeouts, one bounded retry for server errors, and 429 deferral. One immutable snapshot per UTC hour supports the latest 24 hours of graphs. The latest ten-minute snapshot and health state are separate objects. The collector deletes a 30-day-old hourly key on each run; after extended outages older missed keys may require housekeeping. No database migration or new API secret is required.

Reads use a five-minute shared server cache; the dashboard refreshes every five minutes. Only existing ADMIN and EMPLOYEE authorities can open the relevant pages. Existing Creator Hub authorization remains authoritative for all creator data; it never enters the shared public archive. Previews fail closed for the production store using a build-generated nonsecret context marker.

## Interpretation and limits

Cross-source matching is exact normalized topic matching. Country duplication within Google is not independent corroboration. No fuzzy matching, demographics, viral probabilities or commercial opportunity scores are fabricated. Trends expire from the active radar after one hour without a fresh observation. Source failures remain visible, including all-source failure without erasing the last successful snapshot. Manual topic research opens original provider search; browser-local starred topics filter collected data and are not shared persistent watchlists.

Authorized creator reached-audience age/gender/country distributions are context for creator fit, not demographics of trend participants. Employees do not inherit creator administration permissions.

This release is an automated public-demand radar, not complete platform-wide TikTok trend discovery. TikTok global trend data, deeper regional/demographic breakdowns, shared watchlists, creator matching, approval/workflow state, outcome attribution and prospective detection evaluation remain separate implementation work. Existing replay accepts timestamped manual signals with availability gates. Public archive observation times reflect actual collection; backdated publication timestamps do not make data available to a replay earlier than collection.

## Verification

Secret-free tests cover feed validation, time gating, duplicate observations, source independence, stale expiry, adapter failure and 429 handling. Existing shell tests cover role routing. A live read-only adapter smoke test returned data from all six feeds. Production verification must additionally confirm the deployed scheduler writes the archive and the authenticated dashboard reads it.

## Visual overview (December 4)

The main workspace now separates Overview, Research a topic, and Data connections. It replaces the repeated open feed cards with a short factual readout, a search-bucket comparison bar chart, a chart-readiness donut, and a selected-topic history line chart. Feed position is no longer drawn as momentum. Counts remain approximate provider lower bounds, with unknown measurement windows made explicit. A gender donut and age breakdown appear only when authorized creator audience data exists. Raw JSON replay is collapsed under Advanced tools.

These visuals do not add external data or an AI forecasting model. The source panel makes outstanding connections explicit: full Google Trends access (official alpha), commercial TikTok trend discovery, and YouTube US popularity charts. Platform-wide demographic and geographic breakdowns require provider support. Public Research API eligibility is not a commercial integration route for EMG; TikTok's official FAQ excludes commercial users.
