import { Button, buttonVariants, ChevronDown, Folder, X } from "@openbot/ui";
import type { AgentProfile } from "@openbot/ui/data";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, onSettled, Show } from "solid-js";
import { createScrollFades } from "../../components/createScrollFades";
import { AgentPicker, type AgentPickerAgent } from "../agents/AgentPicker";
import { FileList } from "./FileList";
import { fileCountLabel, type StoredFileAction, type StoredFileRow } from "./files-view";
import type { WorkspaceDirectory } from "@openbot/contracts/ipc";
import { WorkspaceDirectoryTree } from "./WorkspaceDirectoryTree";

export interface ConversationFilesPanelProps {
  conversationTitle: string;
  files: readonly StoredFileRow[];
  chatBytes: number;
  agents?: readonly AgentProfile[];
  loading?: boolean;
  canDelete?: boolean;
  error?: string | null;
  onRetry?: () => void;
  width?: number;
  now?: Date;
  onClose: () => void;
  onPreviewFile: (file: StoredFileRow) => void;
  onFileAction: (file: StoredFileRow, action: StoredFileAction) => void | Promise<void>;
  workspaceAgents?: readonly AgentPickerAgent[];
  onOpenWorkspace?: (agentId: string) => void;
  listWorkspaceDirectory?: ((agentId: string, path: string) => Promise<WorkspaceDirectory>) | undefined;
  onOpenWorkspaceFile?: ((agentId: string, path: string) => void) | undefined;
  resizer?: JSX.Element;
}

function WorkspaceFolderEntry(props: { agents: readonly AgentPickerAgent[]; onOpen: (agentId: string) => void }) {
  const { t } = useText();
  const single = () => props.agents.length === 1;
  const openSingle = () => {
    const agent = props.agents[0];
    if (agent) props.onOpen(agent.id);
  };
  return (
    <ul class="file-preview-folder conversation-files-workspace">
      <li>
        <Show
          when={single()}
          fallback={
            <AgentPicker
              agents={props.agents}
              onChange={props.onOpen}
              label={t("files.conversation.workspaces")}
              triggerLabel={t("files.conversation.workspaces")}
              triggerClass={`${buttonVariants({ variant: "ghost" })} file-preview-folder-entry`}
            >
              <Folder class="file-preview-file-icon" aria-hidden="true" />
              <span class="file-preview-folder-name">{t("files.conversation.workspaces")}</span>
              <ChevronDown class="file-preview-file-icon" aria-hidden="true" />
            </AgentPicker>
          }
        >
          <Button variant="ghost" type="button" class="file-preview-folder-entry" onClick={openSingle}>
            <Folder class="file-preview-file-icon" aria-hidden="true" />
            <span class="file-preview-folder-name">{t("files.conversation.workspace")}</span>
          </Button>
        </Show>
      </li>
    </ul>
  );
}

export function ConversationFilesPanel(props: ConversationFilesPanelProps) {
  const { t, format } = useText();
  const fades = createScrollFades();
  const workspaceAgents = () => props.workspaceAgents ?? [];
  const [view, setView] = createSignal<"chat" | "workspaces">("chat");
  const workspaceTreeAvailable = () =>
    props.listWorkspaceDirectory !== undefined &&
    props.onOpenWorkspaceFile !== undefined &&
    workspaceAgents().length > 0;
  onSettled(() => fades.stop);
  return (
    <aside
      id="conversation-files-panel"
      class="browser-panel conversation-files-panel"
      aria-label={t("files.conversation.label", { title: props.conversationTitle })}
      style={props.width ? { "--browser-panel-width": `${props.width}px` } : undefined}
    >
      {props.resizer}
      <header class="file-preview-header conversation-files-header">
        <Folder class="file-preview-file-icon side-panel-pane-title" aria-hidden="true" />
        <h2 class="side-panel-pane-title">{t("files.conversation.title")}</h2>
        <Show when={!props.loading}>
          <span class="conversation-files-summary">
            {t("files.conversation.summary", {
              files: fileCountLabel(props.files.length, t),
              size: format.fileSize(props.chatBytes),
            })}
          </span>
        </Show>
        <Button
          variant="ghost"
          type="button"
          class="browser-toolbar-button side-panel-pane-close"
          aria-label={t("files.conversation.close")}
          data-cuelume-tap="close"
          onClick={() => props.onClose()}
        >
          <X class="browser-toolbar-icon" />
        </Button>
      </header>
      <div class={["conversation-files-content", fades.classes()]} ref={fades.bind} onScroll={fades.measure}>
        <div ref={fades.watch}>
          <Show
            when={workspaceTreeAvailable()}
            fallback={
              <>
                <Show when={workspaceAgents().length > 0 && props.onOpenWorkspace}>
                  <WorkspaceFolderEntry
                    agents={workspaceAgents()}
                    onOpen={(agentId) => props.onOpenWorkspace?.(agentId)}
                  />
                </Show>
                <FileList
                  label={t("files.conversation.label", { title: props.conversationTitle })}
                  files={props.files}
                  agents={props.agents}
                  showConversation={false}
                  compact
                  groupByDay
                  groupHeadingLevel={3}
                  loading={props.loading}
                  error={props.error}
                  onRetry={props.onRetry}
                  now={props.now}
                  canDelete={props.canDelete}
                  emptyTitle={t("files.conversation.emptyTitle")}
                  emptyDescription={t("files.conversation.emptyDescription")}
                  onPreview={props.onPreviewFile}
                  onAction={props.onFileAction}
                />
              </>
            }
          >
            <div
              class="conversation-files-tabs"
              role="tablist"
              aria-label={t("files.conversation.label", { title: props.conversationTitle })}
            >
              <Button
                type="button"
                variant="ghost"
                size="sm"
                role="tab"
                aria-selected={view() === "chat" ? "true" : "false"}
                class="conversation-files-tab"
                onClick={() => setView("chat")}
              >
                {t("files.conversation.chatFilesTab")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                role="tab"
                aria-selected={view() === "workspaces" ? "true" : "false"}
                class="conversation-files-tab"
                onClick={() => setView("workspaces")}
              >
                {t("files.conversation.workspaceFoldersTab")}
              </Button>
            </div>
            <Show when={view() === "chat"}>
              <FileList
                label={t("files.conversation.label", { title: props.conversationTitle })}
                files={props.files}
                agents={props.agents}
                showConversation={false}
                compact
                groupByDay
                groupHeadingLevel={3}
                loading={props.loading}
                error={props.error}
                onRetry={props.onRetry}
                now={props.now}
                canDelete={props.canDelete}
                emptyTitle={t("files.conversation.emptyTitle")}
                emptyDescription={t("files.conversation.emptyDescription")}
                onPreview={props.onPreviewFile}
                onAction={props.onFileAction}
              />
            </Show>
            <Show when={view() === "workspaces" && workspaceTreeAvailable()}>
              <Show when={props.listWorkspaceDirectory} keyed>
                {(listDirectory) => (
                  <Show when={props.onOpenWorkspaceFile} keyed>
                    {(onOpenWorkspaceFile) => (
                      <WorkspaceDirectoryTree
                        agents={workspaceAgents()}
                        listDirectory={listDirectory()}
                        onOpenFile={onOpenWorkspaceFile()}
                      />
                    )}
                  </Show>
                )}
              </Show>
            </Show>
          </Show>
        </div>
      </div>
    </aside>
  );
}
