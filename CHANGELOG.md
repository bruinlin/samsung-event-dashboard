# Changelog

## 2026-12-10 | Collaboration reliability hotfix

- Record the production database migration for application-level version conflicts (`PT409`/HTTP 409), preventing PostgREST serialization retry loops while preserving stale-write protection and access rules.
- Enforce one Realtime subscription per active event, detach listeners before closing, cancel stale callbacks and pending timers, and use bounded exponential reconnect backoff with jitter.
- Require successful join and heartbeat acknowledgements; reload missed changes on reconnect. Preserve REST editing, public browsing and existing event data.
- Add deterministic Realtime lifecycle and conflict regression coverage; refresh the collaboration script cache key.

## 2026-11-21 | Annual event overview

- Added a 2026 Event Overview with seven source-checked event cards, linking to the three existing event dashboards. Kept direct event routes and the default landing event unchanged.

## 2026-11-21 | ICCAD workstream closeout

- Closed the existing applicable ICCAD workstreams; marked PR & Media as No Need and excluded it from progress. Added one pending, separate post-event Survey workstream. No other event records or database permissions changed.

## 1.9.8-web - 2026-11-08

- Preserve Workstream and Stage overlay versions even when every override flag is unset, preventing false save conflicts for seeded rows.
- Keep seeded timestamps and Member attribution out of live-update and edit-dialog metadata unless a field override exists.
- Add `node scripts/check_overlay_versions.mjs` to cover current-version saves, stale-version rejection, baseline display and actual-update attribution.

## 1.9.7-web - 2026-10-27

- Updated all 12 ICCAD workstreams with reviewed planning assessments and visible explanations distinguishing planning estimates from verified completion and unverified baseline progress.
- Scheduled internal task and stage targets separately from the confirmed October 31 attendee-form deadline, retaining the November 19–20 event dates and marking internal targets as proposals awaiting confirmation.
- Completed only the confirmed exhibit list and the documented design brief/initial design; kept unknown actual completion dates blank and retained every existing owner.
- Added three onsite execution stages and the standard Social Content Draft/Publish stages, with conditional publication scope and parallel onsite preparation actions.
- Added ICCAD planning validation for date ordering, completion scope, deadline labels and preservation of unrelated data; refreshed ICCAD and registry cache versions.

## 1.9.6-web - 2026-10-27

- Replaced the ICCAD 2026 showcase shorthand in Event Overview and Demo List with the latest five confirmed names: 2.3D Cube-E, 3D IC Cube-T/H, 2nm GAA Wafer, All-in-one Heterogeneous, and The Evolution of Transistors.
- Removed 3nm Wafer from the current ICCAD showcase without changing other confirmed event or planning details.
- Refreshed the ICCAD data and event registry cache versions.

## 1.9.5-web - 2026-10-27

- Updated ICCAD 2026 to the confirmed 54㎡ booth and 2.3D, 3D Cube, and 2nm/3nm Wafer showcase.
- Retained HPC content, reduced Auto content, and recorded cancellation of exhibit transport for ICCAD only.
- Recorded two received, playable large-screen videos and the planned approximately 60㎡, U-shaped meeting room for approximately 18 people, with rental still pending.
- Recorded customer and Samsung attendee lists as under confirmation; preserved existing statuses, progress, owners, deadlines, and other event data.
- Refreshed the ICCAD data and event registry cache versions.

## 1.9.4-web - 2026-09-09

- Closed ODX 2026 as a Completed event with final event, Booth, keynote, on-site forum, PR and Social results from the Final Post-event Report.
- Completed all 13 Workstreams and all registered Keynote, Social and Post-event Report stages without inferring missing completion dates.
- Replaced pre-event agenda timings, demo scope and planning language with final actual outcomes; added the confirmed PR, KOL and Social publication links.
- Kept zNAND-O Keynote-only and did not expose the internal Final Post-event Report PDF.
- Removed the unavailable Tech Article Views Hero KPI while preserving the completed Technical Publications workstream and its content.

## 1.9.3-web - 2026-08-30

- Updated confirmed ODX 2026 execution progress: all workstreams except Contract, Social Communication, PR & Media, and Post-event Report are now Completed at 100%.
- Completed all Main Forum Keynote stages.
- Preserves DDL, owner and unrelated Workstream data in the static baseline.

## 1.9.2-web - 2026-08-28

- Updated ODX 2026 award information with three confirmed Samsung award categories while retaining the exact presentation timing as TBD.
- Removed zNAND-O from the Booth showcase; zNAND-O is now Keynote-only.
- Refreshed Booth showcase and pre-recorded system demo scope.
- Confirmed TMTPost / 钛媒体 interview with Micheal Feng / 冯方.
- Updated KOL activity to 智能纪元AGI Booth Exploration.
- Refreshed related ODX static descriptive content without changing Collaboration workstream/stage state.

## 1.9.1-web - 2026-08-27

- Removed browser-side PDF upload and its uninstalled migration dependency; private PDF delivery now uses the established mapping and signed Preview / Download flow.
- Added the trusted local `upload-private-document.mjs` workflow for administrator-managed Preview and Final versions.
- Registered six controlled ODX 2026 Preview PDF records and uploaded their private objects through the local administrator workflow.
- Reinitialized edit dialogs from refreshed effective records by ID and normalized Planning/Completed progress before every save.
- Fixed date-only document metadata so `YYYY-MM-DD` renders without a timezone-derived time.

## 1.9.0-web - 2026-08-27

- Added a shared private PDF version model for Preview and Final documents, with authorized browser upload, signed preview and download flows after the incremental Supabase migration is applied.
- ODX Resources and Documents now coexist in the same panel; ODX retains All Attachments and Photo Live external link cards.
- Fixed the duplicate ODX Booth Design `latestUpdate` property without changing its confirmed content.

## 1.8.9-web - 2026-08-27

- Added external Resource Links mode for ODX 2026.
- ODX resources are organized into All Attachments and Photo Live; links can be populated later directly in event data.
- Existing controlled document downloads remain unchanged for other events.

## 1.8.8-web - 2026-08-26

- ODX 2026: confirmed the physical / technology showcase and three pre-recorded system demo videos.
- Confirmed the Main Forum keynote title and refreshed speaker information.
- Restructured the Sep. 3 On-site Tech Forum as a shared 30-minute session with 何兴 and Micheal Feng / 冯方, retaining the final dialogue format as TBD.
- Added Micheal Feng onsite PR interview and 智能纪元 KOL booth-tour information.
- Refreshed related ODX workstream updates and data-quality validation.

## 1.8.7-web - 2026-08-26

- ODX 2026: replaced tentative On-site Forum and Award information with the latest confirmed Samsung agenda, speakers and timing; retained the Award Ceremony time as tentative around 10:00.
- Updated the ODX Main Forum Chinese speaker title to the confirmed current wording.

## 1.8.6-web - 2026-08-21

- Added a three-stage ODX Social Communication workflow (Planning Draft, Content Draft, Publish) without changing the confirmed existing progress, owner or DDL values; the new unconfirmed stage DDLs remain blank.
- Made Calendar overdue counts task/stage-only, added an exact overdue-DDL drill-down with task focus, and unified derived overdue display across workstream, Calendar and stage detail views.
- Added an idempotent Social-stage baseline migration for collaboration editing after database application.

## 1.8.5-web - 2026-08-18

- Hero Result Metrics use one five-card row on desktop, while retaining responsive wrapping on narrow screens.

## 1.8.4-web - 2026-08-18

- ODX 2026: added five pre-event Hero result metric placeholders for booth traffic, onsite forum attendance, follower growth, PR coverage and tech article views.

## 1.8.3-web - 2026-08-18

- ODX 2026: added bilingual Main Forum Keynote speaker and title information.

## 1.8.2-web - 2026-08-17

- ODX 2026: refreshed all existing workstream progress, status, latest updates and next actions based on current project development.

## 1.8.1-web - 2026-08-17

- ODX 2026: updated booth number, participation forms, breakout session and on-site tech forum information.

## 1.8.0-web - 2026-08-06

- Adopted the Process-Only model: every executable ODX item is now a Workstream or a Stage, and the Calendar is derived only from Event Day, Task Final DDL, and Stage DDL.
- Replaced the five remaining ODX dated records with four editable ODX workstreams, including the two-stage Post-event Report process.
- Removed the deprecated data, Calendar, documentation, SQL-check and runtime rendering paths while retaining the existing event, workstream, session and document structures.
- Added the idempotent 005 baseline migration for the four new ODX workstreams and two new report stages without changing existing collaboration overlays.

## 1.7.3-web - 2026-08-06

- Removed ODX Calendar Milestones that duplicated existing Task Final DDLs or Stage DDLs.
- Retained only independent ODX cross-task milestones, including the distinct Product Information & Assets confirmation.
- Completed ODX data consistency validation without changing unconfirmed project facts.

## 1.7.2-web - 2026-08-05

- Improved Collaboration access UX with refresh-on-activity, refresh-before-edit/download, clear event-specific role labels, and a read-only My Access dialog.
- Removed the inactive Calendar Active Only control while retaining the working Calendar filters and Include Completed option.
- Added the latest public Overlay update timestamp to the Hero, with a safe static-baseline fallback when the Overlay is unavailable.
- Updated collaboration wording and runtime cache references to `v=1.7.2`.

## 1.7.0-web - 2026-08-01

- Added manually maintained integer Workstream Progress overlays with server-side 0–100 validation, Planning=0 and Completed=100 enforcement, version-safe audit history, and Stage-completion reference display.
- Added local administrator assignment of one, comma-separated, or dynamically resolved `all` event IDs after full validation, without exposing credentials or raw API errors.
- Moved the active OCTS document-delivery path to private `event-files` object mappings and short-lived authorized signed URLs; public viewers retain document metadata but cannot request a file.
- Made the V1.7 migration overload-safe by discovering legacy `update_workstream_overlay` identities from `pg_proc` before removing them, instead of assuming one historical signature.
- Migrated the four approved OCTS PDFs to the private `event-files` Bucket after object, PDF MIME and short-lived signed-link checks; removed the active repository copies and static paths.

## 1.6.7-web - 2026-07-30

- Refreshed activity-data cache keys so GitHub Pages retrieves the Collaboration V1.6.6 canonical-status records together with the updated application assets.

## 1.6.6-web - 2026-07-30

- Unified Workstream and Stage status handling to Planning, In Progress, Under Review, Completed, and Blocked, with a guarded incremental Supabase migration for existing overlay values.
- Added editable plain-text Workstream Latest Update and Next Action overlays, including version-safe RPC updates, public read-only overlay rendering, and individual audit history records.
- Refined the collaboration editor, task table wrapping, action-column sizing, status colours, and cache versions for more reliable desktop and mobile editing.

## 1.6.5-web - 2026-07-30

- Replaced the visible member Magic Link / OTP flow with administrator-created email-and-password sign-in, retaining the public Dashboard and existing RLS, role, edit RPC, Realtime and audit behavior.
- Added an authenticated Change Password dialog that updates only the current user's password through Supabase Auth and does not send email.
- Retained the legacy Magic Link code and callback support as inactive UI for a future SMTP-enabled rollout.
- Added a Git-ignored local administrator script for creating confirmed Auth users, approving Profiles, assigning Viewer/Editor event roles, and resetting passwords without exposing a service-role key or password to browser code or Git.

## 1.6.4-web - 2026-07-30

- Send the Supabase Auth `redirect_to` value as a query parameter on `POST /auth/v1/otp`. GitHub Pages always uses its canonical production URL; only `http://localhost:3000/` uses the local redirect URL.

## 1.6.3-web - 2026-07-30

- Hide Workstream and Stage editing controls for public viewers and read-only signed-in users. The controls now re-render after an authorization change; database RPC authorization remains the enforcement boundary.

## 1.6.2-web - 2026-07-30

- Restored anonymous and authenticated read-only access to the Dashboard Overlay through the narrowly scoped `get_public_dashboard_updates` RPC. It returns only Status, DDL, Owner, Completed Date, update metadata, version and the corresponding set flags; it does not expose email, UUID, membership, credentials or Storage object paths.
- Kept direct business-table RLS, private Storage and all edit RPC authorization unchanged: only approved event Editors and approved Admins can write.
- Returned approved repository PDFs to direct public download actions. The static event files remain the public baseline if Supabase is unavailable.
- Tracked the browser-safe production `config.js` so GitHub Pages can connect to the public Overlay without deployment secrets or a build step.

## 1.6.1-web - 2026-07-30

- Added an HTTP-only Supabase email redirect target and safe Magic Link callback session restoration for local collaboration testing.
- Added the dependency-free `scripts/local-auth-server.mjs` test server on `http://localhost:3000/`; `file://` remains supported only for offline public viewing.

## 1.6.0-web - 2026-07-29

- Tightened the pending collaboration migration to require an approved profile plus activity membership (or approved Admin) before reading any collaboration overlay, Realtime change, document mapping or Private Storage file. Anonymous collaboration reads are revoked.
- Renamed the authenticated overlay RPC to `get_dashboard_updates`, revoked browser execution of all `dashboard_private` helpers, and kept private-helper authorization inside controlled SECURITY DEFINER RPCs.
- Added optional Supabase invite-only email OTP with Guest, Viewer, Editor and Admin access states while keeping public static viewing available when Supabase is missing or unavailable.
- Added field-level Workstream and Stage overlays, activity membership, RLS-enforced updates, version conflict protection, update metadata, Change History and authenticated Realtime refresh without replacing complete event JSON payloads.
- Added in-page Status, DDL and Owner editing for authorized members. Parent task Status and Progress remain derived from Stage records.
- Replaced direct document actions with authenticated Private Storage signed-URL requests and documented the four existing OCTS PDFs that remain public until migration is verified.
- Added idempotent database/seed SQL, safe configuration templates, OTP/Redirect/Storage setup instructions, hash navigation synchronization and local collaboration checks.

## 1.5.2-web - 2026-07-29

- Moved confirmed Participation information from the ODX and ICCAD Event Overview cards into their Hero metadata rows, using the same inline treatment as OCTS Hero metadata.
- Condensed the shared Booth Presentation / Main Forum Keynote card into compact presenter, schedule, status and topic rows, and rebalanced the two-card Overview layout. OCTS participation content and event facts remain unchanged.
- This is a local Working revision pending user review; no commit, push or deployment was performed.

## 1.5.1-web - 2026-07-29

- Corrected ICCAD 2026 to use the same six-section ODX/OCTS dashboard structure: Event Overview, Project Calendar, Workstream Progress, Sessions & Speakers, Attention Needed, and Documents & Deliverables.
- Replaced the ICCAD-specific overview, process table and operational module cards with the standard three-card Overview, shared Calendar and 12 practical ODX-style workstreams. Unconfirmed Final DDL and stage DDL fields are intentionally empty rather than removed.
- Configured the shared Overview renderer to allow an event-specific presentation label. ICCAD now displays Booth Presentation / 展台演讲 while ODX and OCTS retain Main Forum Keynote / 主论坛演讲.
- Added optional Hero website links for ICCAD, ODX and OCTS. No existing event facts, workstreams, dates, speakers, booth information, statuses or results were changed.
- This is a local Working revision pending user review; no commit, push or deployment was performed.

## 1.5.0-web - 2026-07-29

- Added ICCAD 2026 as an independent selectable event dataset with confirmed Sponsor + Booth participation, 56 sqm booth, booth location C009-010 / C019-020 / C029-030, Keynote marked Not Applicable, and Booth Presentation marked Under Discussion.
- Added an ICCAD project-process view with nine workstreams and 69 initial tasks using Owner, Status, Progress, Dependency, Next Action, Risk, Notes and File Link fields; all unconfirmed values remain `TBD`.
- Added ICCAD-specific overview and operational module cards for participation, booth, Booth Presentation, demos, engagement, budget/procurement, onsite operation and post-event results without changing the homepage layout.
- Disabled Project Calendar, task/stage DDLs, overdue states and deadline-derived attention only for ICCAD; existing ODX and OCTS calendar and DDL behavior remains enabled.
- Verified ICCAD desktop and mobile responsive layouts, event switching and filters, and confirmed no browser console errors. This remains a local Working version pending user review; no commit, push or deployment was performed.

## 1.4.7-web - 2026-07-29

- Updated ODX 2026 to the confirmed September 2–4 event date range and recorded the Main Forum Keynote date as September 3, while retaining its confirmed 10:30–10:45 time.
- Updated the supplied ODX task and stage DDLs and added concise date-grouped ODX timeline milestones for the specified gift, agenda, product, PR and report checkpoints.
- Hero now displays confirmed multi-day event ranges, and Event Overview displays an optional confirmed keynote date alongside its time.

## 1.4.6-web - 2026-07-26

- Moved Documents & Deliverables from the main column to directly below Attention Needed in the side column, without changing document data or download behavior.
- Condensed side-column document records into a compact list with a single file/download summary, compact category filters, metadata and full-width download actions.
- Elevated Event Overview with a restrained Samsung blue-grey panel treatment, stronger heading hierarchy and a wider Keynote group while retaining its compact three-group content model.

## 1.4.5-web - 2026-07-26

- Removed the duplicated top Metric Cards row for Event Status, Workstream Completion, Main Speaker, Location and Report Status.
- Moved the optional event theme into the Hero primary information, where it updates or hides with the selected event.
- Kept Event Overview focused on Participation, Main Forum Keynote, and Booth & Products only.

## 1.4.4-web - 2026-07-26

- Simplified Event Overview into Event Theme, Participation, Main Forum Keynote, and Booth & Products groups, removing repeated date, location, event type, detailed agenda and current summary display.
- Added the confirmed ODX Chinese event theme and Main Forum Keynote time. The ODX keynote topic remains the single existing `TBD` value until a confirmed topic is available.
- Improved responsive Overview density with a compact theme strip, three adaptive desktop groups and a single-column mobile layout.

## 1.4.3-web - 2026-07-26

- Removed the duplicate ODX 2026 Event Day milestone; the existing event date continues to generate the single Calendar Event Day entry.
- Replaced the right-column Key Milestones display with Attention Needed, derived from existing task and stage status, DDL and owner fields. It shows at most one highest-priority concern per workstream and reuses Calendar task-focus behavior.
- Documented that milestones are reserved for independent cross-task decision points and must not duplicate Event Day, task Final DDLs or stage DDLs.

## 1.4.2-web - 2026-07-26

- Made the compact Two-Week Agenda the default Calendar view on desktop and mobile, with Previous, Today and Next navigation in 14-day increments.
- Added two vertical week groups that omit empty dates, a filtered Later Deadlines list with five-item default and Show All / Show Less control, and a collapsed Calendar filter panel.
- Kept Month View as an on-demand full-month overview while reducing day-card height, limiting cards to two items and increasing compact item text size.
- Condensed Calendar reminder statistics and increased agenda item text and touch-target sizing without changing event data, DDLs, document delivery logic or task linkage.

## 1.4.1-web - 2026-07-26

- Added confirmed ODX 2026 task and stage DDLs, including completed Speaker Confirmation and the Social Communication planning-draft stage. Unconfirmed Keynote second revision, PR / Media, Onsite Operation and Social task-final DDLs remain blank.
- Changed no-hash activity selection to use registered event dates and overall status: the nearest upcoming non-completed activity opens by default, while valid activity hashes remain authoritative.
- Changed the Calendar initial month to the nearest uncompleted task or stage DDL, with event-date and current-month fallbacks.
- Refreshed the changed runtime resource version parameters to `1.4.1`.

## 1.4.0-web - 2026-07-26

- Added Project Calendar with derived Month View and Upcoming 14 Days view. Calendar entries are generated only from event dates, milestones, task Final DDLs and stage DDLs.
- Added Calendar category, owner, active/completed and item-type filters, deadline reminder statistics, daily overflow details and task/stage navigation from calendar entries.
- Standardized `workstreams[].dueDate` as Final DDL and added optional `stages[].dueDate` fields. Blank dates remain blank and display as Missing DDL; no historical or future dates were inferred.
- Expanded stage-task summaries with Current Stage, Stage Status, Stage DDL, stage progress and Final DDL. Stage trackers now show status, DDL and actual completion date separately.
- Added DDL validation for date format, stage order and task-versus-final-stage deadlines, plus visible reminders for completed stages that lack actual completion dates.

## 1.3.0-web - 2026-07-26

- Grouped Workstream Progress into Business & Commercial, Event Operations & Content, and Social, PR & Reporting, with compact per-category completion summaries and collapse controls.
- Added optional stage tracking. Tasks with `stages` now calculate their visible status and progress from the stage records; simple tasks continue to use their existing status and progress fields.
- Added five-stage Keynote tracking and selective completed-stage records for OCTS Keynote, Booth Design, Social Communication, and Post-event Report; all OCTS workstreams remain Completed at 100%.
- Restructured ODX around currently managed tasks only, normalized its invalid `Progressing` values to `In Progress`, and retained existing known progress values without adding unverified dates or milestones.
- Reworked the Workstream module for 390px screens so task entries become compact cards without horizontal page overflow. Documents & Deliverables logic and downloads are unchanged.

## 1.2.1-web - 2026-07-23

- Updated the independent ODX 2026 event record with confirmed event details, sponsorship level, participation format, Booth area and Main Forum speaker information.
- Reset all 15 ODX 2026 workstreams to Not Started at 0% while retaining the OCTS owner mapping and leaving dates, completion dates and remarks empty.
- Added conditional Event Overview fields for sponsorship, participation form, Booth area, Booth number and detailed agenda; these fields appear only when event data supplies them.

## 1.2.0-web - 2026-07-23

- Marked all 15 OCTS 2026 workstreams and all recorded milestones as Completed; Workstream Completion now evaluates to 100%.
- Added ODX 2026 to the event selector with confirmed date and theme, and marked unconfirmed event information as pending completion.
- Added conditional Event Theme / 大会主题 rendering in Event Overview without changing Keynote topic fields.

## 1.1.2-web - 2026-07-22

- Merged the former Key Documents and Final Deliverables areas into one Documents & Deliverables module.
- Streamlined the visible file list to the three reviewed downloadable Main Forum files and the user-approved Final Post-event Report PDF.
- Removed Breakout, commercial, design, operations and other non-essential document entries from the dashboard view; their project progress remains in Workstream Progress.
- Kept the review exception for the Final Post-event Report narrowly bound to its exact SHA-256 in the download safety allowlist.

## 1.1.1-web - 2026-07-22

- Added the reviewed Final Main Forum speech script alongside the Chinese and English Final Keynote PDFs.
- Confirmed GitHub Pages as the acceptance target for downloadable Final files; Cloudflare download parity is not required for files above its static-asset limit.
- Refreshed static asset version parameters so browsers load the final three-file registry.

## 1.1.0-web - 2026-07-22

- Added the OCTS 2026 Final Deliverables module with category filters and file statistics.
- Published the reviewed Chinese and English Final Main Forum Keynote PDFs and Final speech script under repository-relative download paths.
- Set GitHub Pages as the Final-file download acceptance target; 30+ MiB Keynote PDFs exceed the current Cloudflare Workers static-asset limit.
- Added download inventory, file existence, path, hash-aware content, metadata and sensitive-value safety checks.
- Added responsive Final Deliverables cards and documented the future Final-file maintenance workflow.
- Added static asset version parameters so deployed browsers refresh the updated dashboard and event data together.

## 1.0.0-web - 2026-07-22

- Prepared the existing Samsung Event Dashboard as a framework-free static website for GitHub and Cloudflare Pages.
- Preserved the existing visual design, responsive layout, workstream logic and OCTS 2026 data.
- Added the missing `assets` and `data` runtime files required by `index.html`.
- Added root-level `event_data.js` as the event registry used by the static deployment.
- Kept Supabase integration disabled; the release uses local JavaScript data only.
- Excluded local backups, legacy deployment helpers, generated SQL and secrets from Git.
- Fixed narrow-screen containment so the workstream table scrolls inside its panel instead of widening the page.
