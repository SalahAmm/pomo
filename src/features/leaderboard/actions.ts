"use server";

import { z } from "zod";
import {
  actionError,
  actionOk,
  errorMessage,
  zodMessage,
  type ActionResult,
} from "@/lib/action-result";
import type { Settings } from "@/lib/domain";
import { getLocalLlmBrain } from "./ai/bot-brain";
import {
  deleteModelFile,
  getModelStatus,
  startModelDownload,
  type AiModelStatus,
  type BotAiModelId,
} from "./ai/model-store";
import {
  forgetUserMemories,
  getChatData,
  joinGroup,
  postUserMessage,
  toggleFriend,
} from "./service";
import type { ChatMessageView } from "./types";

const chatScopeSchema = z.enum(["global", "squad", "dm"]);

const postMessageSchema = z.object({
  text: z.string().trim().min(1).max(500),
  scope: chatScopeSchema,
  squadSlug: z.string().min(1).max(60).optional(),
  dmBotSlug: z.string().min(1).max(60).optional(),
});

const listChatSchema = z.object({
  scope: chatScopeSchema,
  squadSlug: z.string().min(1).max(60).optional(),
  dmBotSlug: z.string().min(1).max(60).optional(),
});

const modelIdSchema = z.enum(["qwen3.5-2b", "qwen3-1.7b"]);

export async function postChatMessageAction(
  input: unknown,
): Promise<ActionResult<{ userMessage: ChatMessageView; reply: ChatMessageView | null }>> {
  const parsed = postMessageSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  try {
    return actionOk(await postUserMessage(parsed.data));
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function listChatAction(input: unknown): Promise<ActionResult<ChatMessageView[]>> {
  const parsed = listChatSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  try {
    return actionOk(
      await getChatData(parsed.data.scope, parsed.data.squadSlug, parsed.data.dmBotSlug),
    );
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function joinGroupAction(squadSlug: unknown): Promise<ActionResult<{ ok: true }>> {
  const parsed = z.string().min(1).max(60).safeParse(squadSlug);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  try {
    await joinGroup(parsed.data);
    return actionOk({ ok: true });
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function toggleFriendAction(
  botSlug: unknown,
): Promise<ActionResult<{ isFriend: boolean; botSlug: string }>> {
  const parsed = z.string().min(1).max(60).safeParse(botSlug);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  try {
    return actionOk(await toggleFriend(parsed.data));
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function forgetMyMemoriesAction(): Promise<ActionResult<{ ok: true }>> {
  try {
    await forgetUserMemories();
    return actionOk({ ok: true });
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function getAiModelStatusAction(
  modelId: unknown,
): Promise<ActionResult<AiModelStatus>> {
  const parsed = modelIdSchema.safeParse(modelId);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  try {
    return actionOk(getModelStatus(parsed.data as BotAiModelId));
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function downloadAiModelAction(
  modelId: unknown,
): Promise<ActionResult<AiModelStatus>> {
  const parsed = modelIdSchema.safeParse(modelId);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  try {
    return actionOk(startModelDownload(parsed.data as BotAiModelId));
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function deleteAiModelAction(modelId: unknown): Promise<ActionResult<AiModelStatus>> {
  const parsed = modelIdSchema.safeParse(modelId);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  try {
    await getLocalLlmBrain(parsed.data as BotAiModelId)
      .unload()
      .catch(() => undefined);
    deleteModelFile(parsed.data as BotAiModelId);
    return actionOk(getModelStatus(parsed.data as BotAiModelId));
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export type { AiModelStatus, Settings };
