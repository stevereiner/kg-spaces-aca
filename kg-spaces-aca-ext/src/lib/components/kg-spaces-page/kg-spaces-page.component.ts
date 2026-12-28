import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { FlexibleGraphragUiModule } from '@flexible-graphrag/angular-ui';
import { findEcmTicket } from '../../services/ecm-ticket.util';
import { AcaSelectionService } from '../../services/aca-selection.service';
import { FlexibleGraphragConfigService, ProcessingSessionService } from '@flexible-graphrag/angular-ui';
import type { AskScope, GraphShowEvent } from '@flexible-graphrag/angular-ui';
import { AppConfigService, AuthenticationService } from '@alfresco/adf-core';

/**
 * The KG Spaces page: the five Flexible GraphRAG tabs hosted inside ACA.
 *
 * Standalone, because ACA instantiates it dynamically from `kg-spaces.plugin.json`. It pulls
 * the shared tabs in by importing the library's NgModule -- the same thing ACA's own
 * AboutComponent does with AboutModule.
 *
 * Authentication: the Alfresco ticket ADF already holds is passed to the backend inside the
 * ingest payload (`alfrescoConfig.ticket`), never captured from a login form. The backend
 * accepts it as a pass-through credential, so no password is involved anywhere in this flow.
 */

/** Same Alfresco server? (an /alfresco suffix, trailing slashes and case don't matter) */
function sameAlfrescoServer(a: string, b: string): boolean {
  const norm = (u: string) => (u || '').trim().replace(/\/+$/, '').replace(/\/alfresco$/i, '').toLowerCase();
  return norm(a) === norm(b);
}

@Component({
  selector: 'kg-spaces-page',
  imports: [CommonModule, MatCardModule, MatIconModule, MatTabsModule, FlexibleGraphragUiModule],
  templateUrl: './kg-spaces-page.component.html',
  styleUrls: ['./kg-spaces-page.component.scss']
})
export class KgSpacesPageComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly selection = inject(AcaSelectionService);
  private readonly fgConfig = inject(FlexibleGraphragConfigService);
  private readonly appConfig = inject(AppConfigService);
  private readonly authentication = inject(AuthenticationService);
  private readonly session = inject(ProcessingSessionService);

  selectedTabIndex = 0;
  /**
   * The title bar's how-to line: its text (plugins.kgSpaces.titleHint; "" hides it) and when it
   * shows (plugins.kgSpaces.titleHintMode): "untilUsed" (default) until this browser first uses
   * Add to KG Spaces, "always", or "never".
   */
  titleHint = '';
  private static readonly USED_KEY = 'kgSpaces.addToKgSpacesUsed';

  hasConfiguredSources = false;
  configuredDataSource = '';
  configuredFiles: any[] = [];
  configuredFolderPath = '';
  repositoryItemsHidden = false;
  configuredCmisConfig: any = null;
  configuredAlfrescoConfig: any = null;
  configuredNuxeoConfig: any = null;
  configuredWebConfig: any = null;
  configuredWikipediaConfig: any = null;
  configuredYoutubeConfig: any = null;
  configuredCloudConfig: any = null;
  configuredEnterpriseConfig: any = null;
  configurationTimestamp = 0;
  /** AI CHAT answers only from this document / folder ("Ask KG Spaces about this ..."). */
  chatScope: AskScope | null = null;
  /** GRAPH shows the property graph of this document / folder ("View KG Spaces graph of this ..."). */
  graphScope: AskScope | null = null;
  /** GRAPH shows these instead: a "Show graph" on Processing, Hybrid Search or AI Chat (a job, results, sources). */
  graph: GraphShowEvent | null = null;
  graphKey = 0;
  /** The latest graph asked for: a path lookup that finishes after a newer one is dropped. */
  private graphRequest = 0;

  private static readonly CHAT_TAB = 3;
  private static readonly GRAPH_TAB = 4;

  /**
   * Pick up a selection handed over by the toolbar button or context menu, which navigate to
   * /kg-spaces?tab=processing&nodeIds=... The ids are resolved to full nodeDetails because the
   * backend keys off paths, not ids.
   */
  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    // Arriving from Add to KG Spaces (a selection is handed over): the user knows the way now
    if (params.get('nodeIds')) {
      this.rememberAddUsed();
    }
    // Read once: take the hand-over out of the address, so a page refresh starts clean instead
    // of setting the same selection up again (leaving and coming back still restores it, below)
    if (params.get('nodeIds') || params.get('nodeId')) {
      void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    }
    this.titleHint = this.hintToShow();
    if (params.get('tab') === 'chat' && params.get('nodeId')) {
      this.askAbout(params.get('nodeId')!, params.get('nodeName') || '', params.get('isFolder') === 'true');
      return;
    }
    if (params.get('tab') === 'graph' && params.get('nodeId')) {
      this.viewGraph(params.get('nodeId')!, params.get('nodeName') || '', params.get('isFolder') === 'true');
      return;
    }
    const nodeIds = (params.get('nodeIds') || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!nodeIds.length) {
      // Opened without a selection (the navbar link, or coming back from elsewhere in ACA):
      // this page is a route, so leaving destroyed it -- take back what it had.
      this.restoreSelection();
      return;
    }
    if (params.get('tab') === 'processing') {
      this.selectedTabIndex = 1;
    }
    this.selection.resolveNodeDetails(nodeIds).subscribe(async (nodeDetails) => {
      if (!nodeDetails.length) {
        console.error(
          '[KG Spaces] none of the selected nodes could be resolved; the Processing tab will ' +
          'show "no data sources configured". Requested ids:', nodeIds
        );
        return;
      }
      // ACA's document list is multi-select and may mix files and folders. The backend
      // handles that natively -- it routes each nodeDetails entry on its own isFile/isFolder
      // and uses that entry's own path -- so this top-level path is only a scoping label.
      // A single selection names itself; several share the folder they were selected in, and
      // anything unexpected falls back to the root rather than guessing.
      const parentPath = nodeDetails.length === 1
        ? nodeDetails[0].path
        : this.commonParent(nodeDetails.map((n) => n.path));
      this.configuredDataSource = 'alfresco';
      this.configuredFolderPath = parentPath;
      this.configuredAlfrescoConfig = this.withAcaTicket({
        url: this.fgConfig.alfrescoBaseUrl,
        path: parentPath,
        nodeIds,
        nodeDetails,
        recursive: await this.defaultRecursive()
      });
      this.hasConfiguredSources = true;
      this.configurationTimestamp = Date.now();
    });
  }

  /**
   * "Ask KG Spaces about this document / folder": open AI CHAT scoped to that node. The
   * Processing tab keeps whatever selection it had. The backend matches the scope by node id
   * (a document) or by path (a folder covers everything below it), so resolve the path.
   */
  private askAbout(nodeId: string, name: string, isFolder: boolean): void {
    this.restoreSelection();
    this.selectedTabIndex = KgSpacesPageComponent.CHAT_TAB;
    this.chatScope = this.nodeScope(nodeId, name, isFolder);
    this.withPath(nodeId, name, () => this.chatScope, (scope) => this.chatScope = scope);
  }

  /**
   * "View KG Spaces graph of this document / folder": open GRAPH on that node. The tab loads as soon as it has a scope,
   * and a folder without its path would match every document, so the scope is set once the path is known.
   */
  private viewGraph(nodeId: string, name: string, isFolder: boolean): void {
    this.restoreSelection();
    this.selectedTabIndex = KgSpacesPageComponent.GRAPH_TAB;
    this.graph = null;
    this.graphScope = null;
    const request = ++this.graphRequest;
    this.selection.resolveNodeDetails([nodeId]).subscribe(([node]) => {
      if (request !== this.graphRequest) {
        return;
      }
      const scope = this.nodeScope(nodeId, name, isFolder);
      if (node) {
        this.graphScope = { ...scope, path: node.path, name: name || node.name, is_folder: !!node.isFolder };
      } else if (!isFolder) {
        this.graphScope = scope;   // a document is found by its id alone
      }
    });
  }

  /** "Show graph" on another tab: GRAPH on that job's, those results' or those sources' documents. */
  onShowGraph(event: GraphShowEvent): void {
    this.graphRequest++;
    this.graph = event;
    this.graphKey++;
    this.selectedTabIndex = KgSpacesPageComponent.GRAPH_TAB;
  }

  private nodeScope(nodeId: string, name: string, isFolder: boolean): AskScope {
    return { data_source: 'alfresco', url: this.fgConfig.alfrescoBaseUrl,
             node_id: nodeId, is_folder: isFolder, name: name || undefined };
  }

  /** Add the node's path to a scope once resolved, unless the scope moved on to another node meanwhile. */
  private withPath(nodeId: string, name: string, get: () => AskScope | null, set: (scope: AskScope) => void): void {
    this.selection.resolveNodeDetails([nodeId]).subscribe((details) => {
      const node = details[0];
      const scope = get();
      if (node && scope?.node_id === nodeId) {
        set({ ...scope, path: node.path, name: name || node.name, is_folder: !!node.isFolder });
      }
    });
  }

  private hintToShow(): string {
    const text = this.appConfig.get<string>('plugins.kgSpaces.titleHint',
      'Select Alfresco files and folders in a list view and use Add to KG Spaces to process them here, ' +
      'then use Hybrid Search, AI Query, and AI Chat.');
    const mode = this.appConfig.get<string>('plugins.kgSpaces.titleHintMode', 'untilUsed');
    if (!text || mode === 'never') {
      return '';
    }
    return mode === 'always' || !this.addUsed() ? text : '';
  }

  private addUsed(): boolean {
    try {
      return localStorage.getItem(KgSpacesPageComponent.USED_KEY) === 'true';
    } catch {
      return false;  // storage blocked: keep showing the hint
    }
  }

  private rememberAddUsed(): void {
    try {
      localStorage.setItem(KgSpacesPageComponent.USED_KEY, 'true');
    } catch {
      // storage blocked: the hint just keeps showing
    }
  }

  /**
   * Whose this page's saved state is: the signed-in user's ACA ticket, as the shared library keys
   * its search and chat state. ACA signs out without reloading the page, so a selection or a
   * Processing tab kept in memory must not come back to the next sign-in.
   */
  /** ACA's signed-in user, for the title bar (ACA's own Alfresco: its session is the sign-in). */
  get acaUser(): string | null {
    return this.authentication.getUsername() || null;
  }

  /** ACA's Alfresco server, for the title bar's tooltip. */
  get acaUrl(): string | null {
    return this.appConfig.get<string>('ecmHost', '') || null;
  }

  private owner(): string {
    return findEcmTicket() || '';
  }

  ngOnDestroy(): void {
    this.session.hostSelection = {
      owner: this.owner(),
      chatScope: this.chatScope,
      graphScope: this.graphScope,
      graph: this.graph,
      graphKey: this.graphKey,
      selectedTabIndex: this.selectedTabIndex,
      hasConfiguredSources: this.hasConfiguredSources,
      configuredDataSource: this.configuredDataSource,
      configuredFiles: this.configuredFiles,
      configuredFolderPath: this.configuredFolderPath,
      repositoryItemsHidden: this.repositoryItemsHidden,
      configuredCmisConfig: this.configuredCmisConfig,
      configuredAlfrescoConfig: this.configuredAlfrescoConfig,
      configuredNuxeoConfig: this.configuredNuxeoConfig,
      configuredWebConfig: this.configuredWebConfig,
      configuredWikipediaConfig: this.configuredWikipediaConfig,
      configuredYoutubeConfig: this.configuredYoutubeConfig,
      configuredCloudConfig: this.configuredCloudConfig,
      configuredEnterpriseConfig: this.configuredEnterpriseConfig,
      configurationTimestamp: this.configurationTimestamp,
    };
  }

  private restoreSelection(): void {
    const saved = this.session.hostSelection;
    if (!saved) {
      return;
    }
    if (saved['owner'] !== this.owner()) {
      // signed out (and maybe someone else signed in) since: start empty, Processing tab included
      this.session.hostSelection = null;
      this.session.tab = null;
      return;
    }
    const state = { ...saved };
    delete state['owner'];
    Object.assign(this, state);
    // The ticket may have been renewed since; never hand the backend a stale one
    if (this.configuredAlfrescoConfig?.auth_method === 'ticket') {
      this.configuredAlfrescoConfig = this.withAcaTicket(this.configuredAlfrescoConfig);
    }
  }

  /** The folder every selected node sits in, or '/' when they do not share one. */
  private commonParent(paths: string[]): string {
    const parents = paths.map((p) => p.substring(0, p.lastIndexOf('/')) || '/');
    return parents.every((p) => p === parents[0]) ? parents[0] : '/';
  }

  onConfigureProcessing(): void {
    this.selectedTabIndex = 1;
  }

  onSourcesConfigured(sourceConfig: any): void {
    this.hasConfiguredSources = true;
    this.configuredDataSource = sourceConfig.dataSource || '';
    this.configuredFiles = sourceConfig.files || [];
    this.configuredFolderPath = sourceConfig.folderPath || sourceConfig.path || '';
    this.configuredCmisConfig = sourceConfig.cmisConfig || null;
    this.configuredNuxeoConfig = sourceConfig.nuxeoConfig || null;
    this.configuredWebConfig = sourceConfig.webConfig || null;
    this.configuredWikipediaConfig = sourceConfig.wikipediaConfig || null;
    this.configuredYoutubeConfig = sourceConfig.youtubeConfig || null;
    this.configuredCloudConfig = sourceConfig.cloudConfig || null;
    this.configuredEnterpriseConfig = sourceConfig.enterpriseConfig || null;
    this.configuredAlfrescoConfig = this.withAcaTicket(sourceConfig.alfrescoConfig);
    this.configurationTimestamp = Date.now();
  }

  /**
   * Substitute the signed-in user's ACA ticket for whatever credentials the source form
   * collected. In ACA the user has already authenticated, so asking again would be both
   * redundant and the thing this rewrite exists to remove.
   */
  private withAcaTicket(alfrescoConfig: any): any {
    if (!alfrescoConfig) {
      return null;
    }
    // Only ACA's own Alfresco server: an OTHER SOURCES form pointed at a different server keeps
    // the credentials entered for it (ACA's ticket is not valid there).
    if (alfrescoConfig.url && !sameAlfrescoServer(alfrescoConfig.url, this.fgConfig.alfrescoBaseUrl)) {
      return alfrescoConfig;
    }
    const ticket = findEcmTicket();
    if (!ticket) {
      return alfrescoConfig;
    }
    const { username, password, ...rest } = alfrescoConfig;
    return {
      ...rest,
      url: alfrescoConfig.url || this.fgConfig.alfrescoBaseUrl,
      auth_method: 'ticket',
      ticket
    };
  }

  /**
   * A row's ✕ on the Processing tab: drop that node from the selection (rows are the
   * nodeDetails, in order). A plain path source from the OTHER SOURCES tab has one row, which is
   * hidden instead, as in the standalone app.
   */
  removeRepositoryFile(index: number): void {
    const cfg = this.configuredAlfrescoConfig;
    const nodes: any[] = this.configuredDataSource === 'alfresco' ? cfg?.nodeDetails || [] : [];
    if (!nodes.length) {
      this.repositoryItemsHidden = true;
      return;
    }
    const removed = nodes[index];
    const nodeDetails = nodes.filter((_, i) => i !== index);
    if (!nodeDetails.length) {
      this.hasConfiguredSources = false;
      this.configuredDataSource = '';
      this.configuredFolderPath = '';
      this.configuredAlfrescoConfig = null;
      return;
    }
    const path = nodeDetails.length === 1
      ? nodeDetails[0].path
      : this.commonParent(nodeDetails.map((n) => n.path));
    this.configuredFolderPath = path;
    this.configuredAlfrescoConfig = {
      ...cfg,
      path,
      nodeDetails,
      nodeIds: (cfg.nodeIds || []).filter((id: string) => id !== removed?.id),
    };
  }

  removeUploadFile(index: number): void {
    this.configuredFiles = this.configuredFiles.filter((_, i) => i !== index);
  }

  /**
   * Whether a selected folder brings its subfolders along: plugins.kgSpaces.recursive when set, else the
   * backend's DEFAULT_RECURSIVE (GET /api/ui-defaults), else off (a backend before 0.9.0).
   */
  private async defaultRecursive(): Promise<boolean> {
    const configured = this.appConfig.get<boolean | null>('plugins.kgSpaces.recursive', null);
    if (typeof configured === 'boolean') {
      return configured;
    }
    try {
      const res = await fetch(`${this.fgConfig.apiUrl.replace(/\/+$/, '')}/ui-defaults`);
      return res.ok ? !!(await res.json()).recursive : false;
    } catch {
      return false;
    }
  }
}
