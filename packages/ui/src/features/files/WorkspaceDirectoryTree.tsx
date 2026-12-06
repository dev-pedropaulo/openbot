import type { WorkspaceDirectory, WorkspaceDirectoryEntry } from "@openbot/contracts/ipc";
import {
  Button,
  ChevronDown,
  ChevronRight,
  File,
  Folder,
  FolderOpen,
  Input,
  LoaderCircle,
  RefreshCw,
  Search,
  TriangleAlert,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { Accessor, JSX } from "solid-js";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import type { AgentPickerAgent } from "../agents/AgentPicker";

export interface WorkspaceDirectoryTreeProps {
  agents: readonly AgentPickerAgent[];
  listDirectory: (agentId: string, path: string) => Promise<WorkspaceDirectory>;
  onOpenFile: (agentId: string, path: string) => void;
  onOpenFolder?: ((agentId: string, path: string) => void) | undefined;
  selectedPath?: { agentId: string; path: string } | null | undefined;
  class?: string | undefined;
}

type DirectoryMap = Readonly<Record<string, WorkspaceDirectory>>;
type KeyMap = Readonly<Record<string, true>>;

interface WorkspaceDirectoryTreeState {
  directory: Accessor<DirectoryMap>;
  expanded: Accessor<KeyMap>;
  loading: Accessor<KeyMap>;
  errors: Accessor<KeyMap>;
  query: Accessor<string>;
  key: (agentId: string, path: string) => string;
  visibleEntries: (agentId: string, path: string) => readonly WorkspaceDirectoryEntry[];
  isExpanded: (agentId: string, path: string) => boolean;
  isSelected: (agentId: string, path: string) => boolean;
  load: (agentId: string, path: string, force?: boolean) => Promise<void>;
  toggle: (agentId: string, path: string) => void;
  onOpenFile: (agentId: string, path: string) => void;
  onRetry: (agentId: string, path: string) => void;
}

interface WorkspaceDirectoryListProps {
  agent: AgentPickerAgent;
  path: string;
  depth: number;
  state: WorkspaceDirectoryTreeState;
}

function directoryKey(agentId: string, path: string): string {
  return `${agentId}\n${path}`;
}

function WorkspaceDirectoryList(props: WorkspaceDirectoryListProps): JSX.Element {
  const { t, format } = useText();
  const entries = () => props.state.visibleEntries(props.agent.id, props.path);
  const directory = () => props.state.directory()[directoryKey(props.agent.id, props.path)];
  const key = () => directoryKey(props.agent.id, props.path);

  return (
    <>
      <Show when={props.state.errors()[key()]}>
        <li class="workspace-tree-error" role="alert">
          <TriangleAlert aria-hidden="true" />
          <span>{t("files.workspaceTree.loadFailed")}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => props.state.onRetry(props.agent.id, props.path)}
          >
            {t("files.workspaceTree.retry")}
          </Button>
        </Show>
      </Show>
      <Show
        when={entries().length > 0}
        fallback={
          <Show when={directory() && !props.state.loading()[key()] && !props.state.errors()[key()]}>
            <li class="workspace-tree-empty">{t("files.workspaceTree.empty")}</li>
          </Show>
        }
      >
        <For each={entries()} keyed={(entry) => entry.path}>
          {(entry) => {
            const entryKey = () => directoryKey(props.agent.id, entry().path);
            const expanded = () => props.state.isExpanded(props.agent.id, entry().path);
            const isDirectory = () => entry().kind === "directory";
            return (
              <li class="workspace-tree-node">
                <Button
                  type="button"
                  variant="ghost"
                  class="workspace-tree-row"
                  style={{ "--workspace-tree-depth": String(props.depth) }}
                  aria-current={props.state.isSelected(props.agent.id, entry().path) ? "page" : undefined}
                  aria-expanded={isDirectory() ? (expanded() ? "true" : "false") : undefined}
                  onClick={() => {
                    if (isDirectory()) props.state.toggle(props.agent.id, entry().path);
                    else props.state.onOpenFile(props.agent.id, entry().path);
                  }}
                >
                  <Show
                    when={isDirectory()}
                    fallback={
                      <>
                        <span class="workspace-tree-indent" aria-hidden="true" />
                        <File class="workspace-tree-icon" aria-hidden="true" />
                      </>
                    }
                  >
                    <span class="workspace-tree-chevron" aria-hidden="true">
                      <Show when={expanded()} fallback={<ChevronRight />}>
                        <ChevronDown />
                      </Show>
                    </span>
                    <Show when={expanded()} fallback={<Folder class="workspace-tree-icon" aria-hidden="true" />}>
                      <FolderOpen class="workspace-tree-icon" aria-hidden="true" />
                    </Show>
                  </Show>
                  <span class="workspace-tree-name" dir="auto">
                    {entry().name}
                  </span>
                  <Show when={!isDirectory()}>
                    <span class="workspace-tree-size">{format.fileSize(entry().size)}</span>
                  </Show>
                  <Show when={isDirectory() && props.state.loading()[entryKey()]}>
                    <LoaderCircle class="workspace-tree-spinner" aria-hidden="true" />
                  </Show>
                </Button>
                <Show when={isDirectory() && expanded()}>
                  <Show
                    when={!props.state.errors()[entryKey()]}
                    fallback={
                      <div class="workspace-tree-error" role="alert">
                        <TriangleAlert aria-hidden="true" />
                        <span>{t("files.workspaceTree.loadFailed")}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => props.state.onRetry(props.agent.id, entry().path)}
                        >
                          {t("files.workspaceTree.retry")}
                        </Button>
                      </div>
                    }
                  >
                    <ul class="workspace-tree-list">
                      <WorkspaceDirectoryList
                        agent={props.agent}
                        path={entry().path}
                        depth={props.depth + 1}
                        state={props.state}
                      />
                    </ul>
                  </Show>
                </Show>
              </li>
            );
          }}
        </For>
      </Show>
      <Show when={directory()?.truncated}>
        <li class="workspace-tree-truncated">
          {t("files.workspaceTree.truncated", { name: directory()?.name ?? "" })}
        </li>
      </Show>
    </>
  );
}

function WorkspaceAgentRoot(props: {
  agent: AgentPickerAgent;
  state: WorkspaceDirectoryTreeState;
}): JSX.Element {
  const { t } = useText();
  const path = ".";
  const key = () => directoryKey(props.agent.id, path);
  const expanded = () => props.state.isExpanded(props.agent.id, path);

  return (
    <li class="workspace-tree-node">
      <Button
        type="button"
        variant="ghost"
        class="workspace-tree-row"
        aria-current={props.state.isSelected(props.agent.id, path) ? "page" : undefined}
        aria-expanded={expanded() ? "true" : "false"}
        onClick={() => props.state.toggle(props.agent.id, path)}
      >
        <span class="workspace-tree-chevron" aria-hidden="true">
          <Show when={expanded()} fallback={<ChevronRight />}>
            <ChevronDown />
          </Show>
        </span>
        <Show when={expanded()} fallback={<Folder class="workspace-tree-icon" aria-hidden="true" />}>
          <FolderOpen class="workspace-tree-icon" aria-hidden="true" />
        </Show>
        <span class="workspace-tree-name" dir="auto">
          {props.agent.name}
        </span>
        <Show when={props.state.loading()[key()]}>
          <LoaderCircle class="workspace-tree-spinner" aria-hidden="true" />
        </Show>
      </Button>
      <Show when={expanded()}>
        <Show
          when={!props.state.errors()[key()]}
          fallback={
            <div class="workspace-tree-error" role="alert">
              <TriangleAlert aria-hidden="true" />
              <span>{t("files.workspaceTree.loadFailed")}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => props.state.onRetry(props.agent.id, path)}>
                {t("files.workspaceTree.retry")}
              </Button>
            </div>
          }
        >
          <ul class="workspace-tree-list">
            <WorkspaceDirectoryList agent={props.agent} path={path} depth={1} state={props.state} />
          </ul>
        </Show>
      </Show>
    </li>
  );
}

export function WorkspaceDirectoryTree(props: WorkspaceDirectoryTreeProps): JSX.Element {
  const { t } = useText();
  const [query, setQuery] = createSignal("");
  const [directory, setDirectory] = createSignal<DirectoryMap>({});
  const [expanded, setExpanded] = createSignal<KeyMap>({});
  const [loading, setLoading] = createSignal<KeyMap>({});
  const [errors, setErrors] = createSignal<KeyMap>({});
  const key = directoryKey;

  async function load(agentId: string, path: string, force = false): Promise<void> {
    const entryKey = key(agentId, path);
    if (!force && directory()[entryKey] !== undefined) return;
    setLoading((current) => ({ ...current, [entryKey]: true }));
    setErrors((current) => {
      const next = { ...current };
      delete next[entryKey];
      return next;
    });
    try {
      const result = await props.listDirectory(agentId, path);
      setDirectory((current) => ({ ...current, [entryKey]: result }));
    } catch {
      setErrors((current) => ({ ...current, [entryKey]: true }));
    } finally {
      setLoading((current) => {
        const next = { ...current };
        delete next[entryKey];
        return next;
      });
    }
  }

  function hasMatch(agentId: string, path: string, search: string, visited: Set<string>): boolean {
    const entryKey = key(agentId, path);
    if (visited.has(entryKey)) return false;
    visited.add(entryKey);
    return (
      directory()[entryKey]?.entries.some(
        (entry) =>
          entry.name.toLocaleLowerCase().includes(search) ||
          (entry.kind === "directory" && hasMatch(agentId, entry.path, search, visited)),
      ) ?? false
    );
  }

  const visibleEntries = (agentId: string, path: string) => {
    const entries = directory()[key(agentId, path)]?.entries ?? [];
    const sorted = [...entries].sort((left, right) => {
      if (left.kind !== right.kind) return left.kind === "directory" ? -1 : 1;
      return left.name.localeCompare(right.name);
    });
    const search = query().trim().toLocaleLowerCase();
    if (search === "") return sorted;
    return sorted.filter(
      (entry) =>
        entry.name.toLocaleLowerCase().includes(search) ||
        (entry.kind === "directory" && hasMatch(agentId, entry.path, search, new Set())),
    );
  };
  const isExpanded = (agentId: string, path: string) =>
    expanded()[key(agentId, path)] === true ||
    (query().trim() !== "" && hasMatch(agentId, path, query().trim().toLocaleLowerCase(), new Set()));
  const isSelected = (agentId: string, path: string) =>
    props.selectedPath?.agentId === agentId && props.selectedPath.path === path;

  function toggle(agentId: string, path: string): void {
    const entryKey = key(agentId, path);
    const opening = expanded()[entryKey] !== true;
    setExpanded((current) => {
      const next = { ...current };
      if (opening) next[entryKey] = true;
      else delete next[entryKey];
      return next;
    });
    if (opening) {
      props.onOpenFolder?.(agentId, path);
      void load(agentId, path);
    }
  }

  function onRetry(agentId: string, path: string): void {
    void load(agentId, path, true);
  }

  const state: WorkspaceDirectoryTreeState = {
    directory,
    expanded,
    loading,
    errors,
    query,
    key,
    visibleEntries,
    isExpanded,
    isSelected,
    load,
    toggle,
    onOpenFile: props.onOpenFile,
    onRetry,
  };

  createEffect(
    () => props.agents.length === 1 ? props.agents[0]?.id : undefined,
    (agentId) => {
      if (agentId === undefined) return;
      setExpanded((current) => ({ ...current, [key(agentId, ".")]: true }));
      void load(agentId, ".");
    },
  );

  const expandedDirectories = createMemo(() =>
    Object.keys(expanded()).flatMap((entryKey) => {
      const separator = entryKey.indexOf("\n");
      const agentId = entryKey.slice(0, separator);
      const path = entryKey.slice(separator + 1);
      return agentId && path ? [{ agentId, path }] : [];
    }),
  );

  function refresh(): void {
    for (const entry of expandedDirectories()) void load(entry.agentId, entry.path, true);
  }

  function collapseAll(): void {
    setExpanded({});
  }

  return (
    <section
      class={["workspace-tree", props.class].filter(Boolean).join(" ")}
      aria-label={t("files.library.workspaceFolders")}
    >
      <div class="workspace-tree-toolbar">
        <label class="workspace-tree-search">
          <Search aria-hidden="true" />
          <Input
            type="search"
            aria-label={t("files.workspaceTree.search")}
            placeholder={t("files.workspaceTree.search")}
            value={query()}
            onValueChange={setQuery}
          />
        </label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="workspace-tree-toolbar-button"
          onClick={refresh}
        >
          <RefreshCw aria-hidden="true" />
          {t("files.workspaceTree.refresh")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="workspace-tree-toolbar-button"
          onClick={collapseAll}
        >
          {t("files.workspaceTree.collapseAll")}
        </Button>
      </div>
      <ul class="workspace-tree-list" aria-label={t("files.library.workspaceFolders")}>
        <Show
          when={props.agents.length !== 1}
          fallback={
            <Show when={props.agents[0]}>
              {(agent) => (
                <ul class="workspace-tree-list">
                <WorkspaceDirectoryList agent={agent()} path="." depth={0} state={state} />
                </ul>
              )}
            </Show>
          }
        >
          <For each={props.agents} keyed={(agent) => agent.id}>
            {(agent) => <WorkspaceAgentRoot agent={agent()} state={state} />}
          </For>
        </Show>
        <Show when={props.agents.length === 0}>
          <li class="workspace-tree-empty">{t("files.workspaceTree.empty")}</li>
        </Show>
      </ul>
    </section>
  );
}
