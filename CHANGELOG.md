# Changelog

All notable changes to KG Spaces for Alfresco Content App are documented in this file. Versions
follow the [Flexible GraphRAG](https://github.com/stevereiner/flexible-graphrag) release they go
with, and the `@flexible-graphrag/angular-ui` library version they need.

## [2026-12-27] — v0.12.0: goes with Flexible GraphRAG 0.12.0

### Changed

- Version 0.12.0. Requires `@flexible-graphrag/angular-ui` ^0.12.0, for a Flexible GraphRAG
  0.12.0 backend. The library's UI is unchanged.

### Fixed

- **View KG Spaces graph of this folder** could show documents from outside the folder (the graph
  loaded before the folder's path was known). It now loads once the path is known.

## [2026-11-16] — v0.11.0: goes with Flexible GraphRAG 0.11.0

### Changed

- Version 0.11.0. Requires `@flexible-graphrag/angular-ui` ^0.11.0, for a Flexible GraphRAG
  0.11.0 backend. From the library:
  - **Browse...** in the Sources tab's repository and cloud forms (Alfresco, CMIS, Nuxeo, S3,
    Google Cloud Storage, Azure Blob, Box, Google Drive, OneDrive, SharePoint): pick folders and
    documents one folder level at a time (the backend's `/api/browse`);
  - when the backend fuses results from other backends, those backends' sources and sign-ins
    show with the backend's name.

## [2026-11-10] — v0.10.0: goes with Flexible GraphRAG 0.10.0

### Added

- **View KG Spaces graph of this document / folder**: in the KG Spaces toolbar menu, the context
  menu and (for a document) the viewer's menu. Opens the new **GRAPH** tab on that document or
  folder: the entities, relationships and chunks extracted from it (Cytoscape; layouts, type /
  chunk / relationship toggles, properties panel, double-click to expand, PNG). Scoped the way
  Ask is, and filtered to documents the user may read.
- **Show graph** buttons on the other tabs open GRAPH on those documents: a finished ingest
  (Processing, and each job in its job list), Hybrid Search results, and the sources of an AI
  Query answer or an AI Chat reply.
- `scripts/patch-aca.mjs` allows the graph's CommonJS dependencies (Cytoscape and its layouts) in
  ACA's `app/project.json`.

### Changed

- Requires `@flexible-graphrag/angular-ui` ^0.10.0 (the GRAPH tab) and a Flexible GraphRAG 0.10.0+
  backend (`/api/graph/*`).

## [2026-11-04] — v0.9.1: goes with Flexible GraphRAG 0.9.1

### Changed

- Version 0.9.1. Requires `@flexible-graphrag/angular-ui` ^0.9.1 (no UI changes from 0.9.0) and
  a Flexible GraphRAG 0.9.1+ backend. The backend's 0.9.1 brings OpenArch in its Docker Compose
  stack, faster KG extraction (`KG_EXTRACTION_WORKERS`), security fixes (filesystem ingest
  limited to allowed folders, query injection fixes in several graph adapters and the RDF
  converter, graph Q&A runs only read queries; see its SECURITY.md) and Python 3.15 preparatory
  work.

## [2026-10-19] — v0.8.6: sign-ins for the other sources, title bar

### Added

- **Title bar** above the tabs: the KG Spaces icon and name, a how-to line, and a sign-in pill for
  the other sources in the stores (Nuxeo, CMIS, another Alfresco server, Microsoft 365, Box, Google,
  Azure Storage, Amazon S3). ACA's own Alfresco never needs one: ACA's ticket covers it.
- **Search and chat filter those sources too:** questions carry ACA's ticket plus the user's other
  sign-ins; the Sources chips limit a question to some sources.
- Settings: `plugins.kgSpaces.searchSignIn` (default `true`), `titleHint` (`""` hides it) and
  `titleHintMode` (`untilUsed` default: hidden once the browser has used Add to KG Spaces;
  `always`, `never`).
- From the library: Processing columns for every source, and the Deep checkbox on the Alfresco,
  Nuxeo and Box forms in Other Sources.

### Changed

- Version 0.8.6. Requires `@flexible-graphrag/angular-ui` ^0.8.6 and a Flexible GraphRAG 0.8.6+
  backend.

## [2026-10-18] — v0.8.5 release

Releases the [2026-10-17] change below as v0.8.5.

### Changed

- Version 0.8.5. Requires `@flexible-graphrag/angular-ui` ^0.8.5 (now on npm) and a Flexible GraphRAG 0.8.5+ backend.
- README: Flexible GraphRAG 0.8.5 badge, backend requirement and the `LIB_VERSION` example.

## [2026-10-17] — Other Sources: ingest from another Alfresco server

### Changed

- **Other Sources Alfresco form** (enable it by adding `"alfresco"` to `plugins.kgSpaces.enabledSources`):
  - It can ingest from **another Alfresco server**, using the credentials entered in the form.
  - Before, ACA's ticket replaced them for every URL, so another server's ingest was refused.
  - ACA's own server still uses the ACA sign-in. The form now says so and hides the credential
    fields (from `@flexible-graphrag/angular-ui`).
- **Search and AI chat in KG Spaces stay limited to what ACA's sign-in can read.** Documents from
  another server are left out. They no longer make the whole search fail (Flexible GraphRAG
  backend fix).
- Source forms no longer pre-fill credentials, and the browser's password manager no longer
  autofills them (from `@flexible-graphrag/angular-ui`).
- Requires the updated `@flexible-graphrag/angular-ui` and Flexible GraphRAG backend from
  2026-10-17 (install a local build with `scripts/install-lib-into-aca.sh` until released).

## [2026-10-10] — v0.8.4: open source documents in ACA's viewer, results and answers name their documents

### Added

- **Source documents on results and answers** (from `@flexible-graphrag/angular-ui` 0.8.4): hybrid search results name the document they came from, graph and RDF results included, and AI query and AI chat answers list their **Sources:**.
- **Open an Alfresco source document in ACA's own viewer**, in the same tab, over the document's folder. Closing the viewer returns to KG Spaces on the tab you left, with its search results and chat conversation kept (for the same signed-in user only). Nuxeo, web, Wikipedia and YouTube sources open in a new tab.
- README: Flexible GraphRAG version badge, UI guide link in *Using KG Spaces*, a PROCESSING tab screenshot, and *Open the source document*.

### Changed

- Hybrid search returns full results again (6 instead of 2 for a question about one document): a Flexible GraphRAG 0.8.4 backend fix for searches scoped to what the user may read.
- When the Flexible GraphRAG backend is not running or still starting, the PROCESSING tab says so (with **Retry**) instead of hiding the columns, and START PROCESSING shows why it could not start.
- Requires `@flexible-graphrag/angular-ui` ^0.8.4 and a Flexible GraphRAG 0.8.4+ backend.

### Fixed

- The PROCESSING tab's status (*not ingested* ...) no longer wraps onto two lines in ACA.

## [2026-10-08] — v0.8.3: Ask KG Spaces about a document or folder, answers only from documents the user may read, per-row Processing columns

### Added

- **Ask KG Spaces about this document / folder**: new context menu, toolbar and More actions entries open AI CHAT scoped to the selection, with an *Asking about: ...* bar.
- **Answers only from documents the user may read**: the signed-in user's Alfresco ticket is sent with search, AI query and AI chat requests.
- Per-row **Search+Vector**, **Graphs** and **Auto Sync** columns and the **Jobs** sub-tab, from `@flexible-graphrag/angular-ui` 0.8.3.
- New config keys: `noSourcesMessage`, `goToSourcesLabel`, `chatWelcomeTitle`, `chatWelcomeLines`, `showChatScope`.

### Changed

- The PROCESSING tab is kept across ACA navigation (the session's selection and rows are restored).
- Menu entry styling for the KG Spaces actions.
- Requires `@flexible-graphrag/angular-ui` ^0.8.3 and a Flexible GraphRAG 0.8.3+ backend.
- README: Auto Sync column, Ask about a document / folder, permission-filtered answers, new config keys, `LIB_VERSION` 0.8.3 example.

## [2026-10-02] — v0.8.2: initial release, an Apache 2.0 ACA 8.0 extension on the shared Angular UI library

### Added

- ACA 8.0.0 extension (`kg-spaces-aca-ext`): a KG Spaces page with OTHER SOURCES, PROCESSING, HYBRID SEARCH and AI CHAT tabs from `@flexible-graphrag/angular-ui` (npm).
- **Add to KG Spaces** toolbar and context-menu actions for multi-selected Alfresco files and folders.
- Uses ADF's stored login ticket: no custom login, no password handling.
- Config via `plugins.kgSpaces` in `app.config.json` (`apiUrl`, `alfrescoBaseUrl`, `enabledSources`, `recursive`, `agentIconUrl`).
- `scripts/patch-aca.mjs` wires the extension into an ACA checkout; `scripts/install-lib-into-aca.sh` installs local library builds.
- Docker image: ACA + the extension served by nginx, the library from npm (or a git clone / local tarball).
- Requires a Flexible GraphRAG 0.8.2+ backend.
