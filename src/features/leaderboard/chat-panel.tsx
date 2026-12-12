"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { listChatAction, postChatMessageAction } from "./actions";
import { BotAvatar } from "./leaderboard-row";
import type { ChatMessageView } from "./types";

interface ChatPanelProps {
  scope: "global" | "squad" | "dm";
  squadSlug?: string;
  dmBotSlug?: string;
  title: string;
  subtitle: string;
  initialMessages: ChatMessageView[];
  timeZone: string;
  className?: string;
  readOnlyNote?: string;
}

function mergeMessages(current: ChatMessageView[], incoming: ChatMessageView[]): ChatMessageView[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) {
    if (!m.id.startsWith("temp-")) {
      byId.set(m.id, m);
    }
  }
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function ChatPanel({
  scope,
  squadSlug,
  dmBotSlug,
  title,
  subtitle,
  initialMessages,
  timeZone,
  className,
  readOnlyNote,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageView[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [showNewPill, setShowNewPill] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Poll for proactive bot messages and replies generated in the background.
  useEffect(() => {
    let cancelled = false;
    const id = window.setInterval(async () => {
      const result = await listChatAction({ scope, squadSlug, dmBotSlug });
      if (cancelled || !result.ok) return;
      setMessages((current) => {
        const merged = mergeMessages(current, result.data);
        if (merged.length > current.length && !isNearBottom(scrollRef.current)) {
          setShowNewPill(true);
        }
        return merged;
      });
    }, 20_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [scope, squadSlug, dmBotSlug]);

  useEffect(() => {
    if (!showNewPill) {
      scrollToBottom(scrollRef.current);
    }
    // Only on message-count changes; the ref check inside handles intent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);

  async function send() {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setDraft("");
    const temp: ChatMessageView = {
      id: `temp-${Date.now()}`,
      scope,
      squadSlug: squadSlug ?? null,
      dmBotSlug: dmBotSlug ?? null,
      botSlug: null,
      senderName: "You",
      senderColor: "#B42318",
      body: text,
      kind: "message",
      replyToId: null,
      createdAt: new Date().toISOString(),
    };
    setMessages((current) => [...current, temp]);
    setShowNewPill(false);
    scrollToBottom(scrollRef.current);

    const result = await postChatMessageAction({ text, scope, squadSlug, dmBotSlug });
    setSending(false);
    if (result.ok) {
      setMessages((current) => {
        const withoutTemp = current.filter((m) => m.id !== temp.id);
        const next = [...withoutTemp, result.data.userMessage];
        if (result.data.reply) next.push(result.data.reply);
        return mergeMessages(next, []);
      });
    } else {
      setMessages((current) => current.filter((m) => m.id !== temp.id));
      setDraft(text);
    }
    inputRef.current?.focus();
  }

  const byId = new Map(messages.map((m) => [m.id, m]));

  return (
    <section
      aria-label={title}
      className={cn(
        "border-hairline bg-surface flex min-h-[420px] flex-col overflow-hidden rounded-lg border lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)]",
        className,
      )}
    >
      <header className="border-hairline border-b px-4 py-3">
        <h2 className="text-ink text-[14px] font-medium">{title}</h2>
        <p className="text-muted mt-0.5 text-[11px]">{subtitle}</p>
      </header>

      <div
        ref={scrollRef}
        onScroll={(event) => {
          if (isNearBottom(event.currentTarget)) setShowNewPill(false);
        }}
        className="relative min-h-0 flex-1 overflow-y-auto px-3 py-3"
        role="log"
        tabIndex={0}
        aria-label={`${title} messages`}
      >
        {messages.length === 0 ? (
          <p className="text-muted px-2 py-10 text-center text-[12px] leading-relaxed">
            Quiet so far. The squad starts posting as their study blocks land — say hello and
            someone will answer.
          </p>
        ) : (
          <ol className="space-y-3">
            {messages.map((message) =>
              message.kind === "system" ? (
                <li key={message.id} className="text-muted text-center text-[11px]">
                  {message.body}
                </li>
              ) : (
                <li
                  key={message.id}
                  className={cn("flex gap-2.5", message.botSlug === null && "flex-row-reverse")}
                >
                  {message.botSlug ? (
                    <BotAvatar
                      name={message.senderName}
                      color={message.senderColor}
                      seed={message.botSlug}
                      size="sm"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="bg-signal-strong text-signal-on inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold"
                    >
                      You
                    </span>
                  )}
                  <div
                    className={cn("max-w-[85%] min-w-0", message.botSlug === null && "text-right")}
                  >
                    <p className="text-muted text-[10px]">
                      <span className="text-ink-soft font-medium">{message.senderName}</span>
                      {" · "}
                      {formatTime(new Date(message.createdAt), timeZone)}
                    </p>
                    {message.replyToId && byId.get(message.replyToId) ? (
                      <p className="text-muted truncate text-[10px] italic">
                        ↩ {byId.get(message.replyToId)?.senderName}:{" "}
                        {byId.get(message.replyToId)?.body}
                      </p>
                    ) : null}
                    <p
                      className={cn(
                        "mt-0.5 inline-block rounded-md px-2.5 py-1.5 text-left text-[12.5px] leading-relaxed",
                        message.botSlug === null
                          ? "bg-signal-soft text-signal-ink"
                          : "bg-surface-2 text-ink",
                      )}
                    >
                      {message.body}
                    </p>
                  </div>
                </li>
              ),
            )}
          </ol>
        )}
        {sending ? (
          <p className="text-muted mt-3 px-2 text-[11px]" aria-hidden="true">
            Someone is typing…
          </p>
        ) : null}
      </div>

      {showNewPill ? (
        <button
          type="button"
          onClick={() => {
            setShowNewPill(false);
            scrollToBottom(scrollRef.current);
          }}
          className="bg-ink text-ground mx-auto mb-2 rounded-full px-3 py-1 text-[11px] font-medium"
        >
          New messages
        </button>
      ) : null}

      {readOnlyNote ? (
        <p className="text-muted border-hairline border-t px-4 py-2.5 text-center text-[11px]">
          {readOnlyNote}
        </p>
      ) : null}
      <form
        className="border-hairline flex items-center gap-2 border-t px-3 py-2.5"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label
          htmlFor={`chat-input-${scope}-${squadSlug ?? dmBotSlug ?? "global"}`}
          className="sr-only"
        >
          Message {title}
        </label>
        <input
          id={`chat-input-${scope}-${squadSlug ?? dmBotSlug ?? "global"}`}
          disabled={Boolean(readOnlyNote)}
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={500}
          placeholder="Message the group…"
          className="border-hairline bg-ground text-ink placeholder:text-muted-2 focus:border-signal min-w-0 flex-1 rounded-md border px-3 py-2 text-[13px] outline-none"
        />
        <Button
          type="submit"
          size="sm"
          disabled={!draft.trim() || sending || Boolean(readOnlyNote)}
          aria-label={`Send message to ${title}`}
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          Send
        </Button>
      </form>
    </section>
  );
}

function isNearBottom(element: HTMLElement | null): boolean {
  if (!element) return true;
  return element.scrollHeight - element.scrollTop - element.clientHeight < 80;
}

function scrollToBottom(element: HTMLElement | null): void {
  if (element) {
    element.scrollTop = element.scrollHeight;
  }
}
