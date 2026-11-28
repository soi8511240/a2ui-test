// A2UI 대화 테스트: 왼쪽 대화 + 오른쪽 화면 영역 하나 (화면은 페이지처럼 전환됨).
// 모드 두 가지
// - 실시간(개발 서버 전용): 입력·버튼 action을 개발 서버(vite.config.ts)가 inbox·outbox에 기록하고,
//   에이전트(Claude)가 src/a2ui/chat/outbox.jsonl에 답변·A2UI 메시지를 이어 씀
// - 재생(배포·?mode=replay): src/a2ui/chat/demo.jsonl에 기록된 대화를 다시 보여 줌.
//   기록상 다음이 사용자 요청이면 그 요청 버튼, 버튼 클릭이면 실제로 그 버튼을 눌러야 진행
// 에이전트는 surfaceId "main" 하나만 사용. 화면 전환 = deleteSurface 후 createSurface
import { ourCatalog } from "@/a2ui/ourCatalog";
import { Button, Input } from "@/components/ui";
import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { MessageProcessor, type ActionPayload } from "@a2ui/web_core";
import { useEffect, useRef, useState, type FormEvent } from "react";

const CHAT_FILES = import.meta.glob<string>(
  ["/src/a2ui/chat/outbox.jsonl", "/src/a2ui/chat/demo.jsonl"],
  { query: "?raw", import: "default", eager: true }
);

const SUGGESTIONS = ["로그인 화면 만들어줘", "회원가입 화면 만들어줘"];
const REPLY_DELAY_MS = 700;

type Role = "user" | "agent" | "system";
type ChatMessage = { role: Role; text: string };
// 화면이 새로 만들어질 때마다 version을 올려 전환 효과를 다시 줌
type CurrentScreen = { surfaceId: string; version: number } | null;
type ScriptLine = { raw: string; role?: Role; text?: string; action?: string; label?: string };

function splitLines(text: string | undefined): string[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseScript(text: string | undefined): ScriptLine[] {
  return splitLines(text).map((raw) => {
    try {
      return { raw, ...JSON.parse(raw) };
    } catch {
      return { raw };
    }
  });
}

// 사용자 차례(요청 입력 또는 버튼 클릭)인 줄
function isTrigger(line: ScriptLine | undefined) {
  return line?.role === "user" || line?.role === "system";
}

function getIsReplayMode() {
  if (!import.meta.env.DEV) return true;
  return new URLSearchParams(window.location.search).get("mode") === "replay";
}

function sendToInbox(data: Record<string, unknown>) {
  return fetch("/__a2ui/inbox", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

const DEMO_SCRIPT = parseScript(CHAT_FILES["/src/a2ui/chat/demo.jsonl"]);

function A2uiChat() {
  const [isReplayMode] = useState(getIsReplayMode);
  const [replayCount, setReplayCount] = useState(0);
  const sourceLines = isReplayMode
    ? DEMO_SCRIPT.slice(0, replayCount).map((line) => line.raw)
    : splitLines(CHAT_FILES["/src/a2ui/chat/outbox.jsonl"]);
  const sourceKey = sourceLines.join("\n");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [screen, setScreen] = useState<CurrentScreen>(null);
  const [draft, setDraft] = useState("");
  const processedLinesRef = useRef<string[]>([]);
  const threadRef = useRef<HTMLDivElement>(null);
  const nextScriptLine = isReplayMode ? DEMO_SCRIPT[replayCount] : undefined;
  // 화면에서 눌린 버튼 (처리기 콜백 → 상태로 넘겨 재생 진행 여부를 판단)
  const [pressedAction, setPressedAction] = useState<{ name: string; seq: number } | null>(null);

  // 재생: 다음 사용자 차례 직전까지 에이전트 줄을 차례로 보여 줌
  const revealUntilNextTrigger = (from: number) => {
    let end = from;
    while (end < DEMO_SCRIPT.length && !isTrigger(DEMO_SCRIPT[end])) end += 1;
    window.setTimeout(() => setReplayCount(end), REPLY_DELAY_MS);
  };

  // 재생: 사용자 차례 한 줄을 반영하고 이어지는 에이전트 응답을 보여 줌
  const advanceReplay = () => {
    setReplayCount((count) => {
      revealUntilNextTrigger(count + 1);
      return count + 1;
    });
  };

  const [processor] = useState(
    () =>
      new MessageProcessor<ReactCatalogComponent>([ourCatalog], (action: ActionPayload) => {
        if (!isReplayMode) {
          void sendToInbox({ type: "action", message: { version: "1.0", action } });
          return;
        }
        setPressedAction({ name: action.name, seq: Date.now() + Math.random() });
      })
  );

  // 재생: 기록상 다음 버튼과 같은 버튼을 눌렀을 때만 진행
  useEffect(() => {
    if (!pressedAction || nextScriptLine?.action !== pressedAction.name) return;
    advanceReplay();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 버튼이 눌린 순간에만 판단
  }, [pressedAction]);

  // 재생 시작: 첫 사용자 차례 직전까지 표시
  useEffect(() => {
    if (!isReplayMode) return;
    let end = 0;
    while (end < DEMO_SCRIPT.length && !isTrigger(DEMO_SCRIPT[end])) end += 1;
    setReplayCount(end);
  }, [isReplayMode]);

  // 대화 기록의 새 줄만 처리 (외부 파일·재생 기록 → 화면 동기화)
  useEffect(() => {
    const lines = sourceKey ? sourceKey.split("\n") : [];
    const prev = processedLinesRef.current;
    const newLines = prev.every((line, i) => lines[i] === line)
      ? lines.slice(prev.length)
      : [];
    processedLinesRef.current = lines;
    if (!newLines.length) return;

    const added: ChatMessage[] = [];
    let nextScreen: CurrentScreen | undefined;
    newLines.forEach((line) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(line);
      } catch {
        added.push({ role: "system", text: `읽을 수 없는 줄: ${line.slice(0, 80)}` });
        return;
      }
      if (!("version" in data)) {
        added.push({ role: (data.role as Role) ?? "agent", text: String(data.text ?? "") });
        return;
      }
      try {
        processor.processMessages([data as never]);
        const created = data.createSurface as { surfaceId?: string } | undefined;
        const deleted = data.deleteSurface as { surfaceId?: string } | undefined;
        if (deleted?.surfaceId) nextScreen = null;
        if (created?.surfaceId) {
          nextScreen = { surfaceId: created.surfaceId, version: Date.now() + Math.random() };
        }
      } catch (e) {
        added.push({ role: "system", text: `화면 메시지 오류: ${(e as Error).message}` });
      }
    });

    if (added.length) setMessages((items) => [...items, ...added]);
    if (nextScreen !== undefined) setScreen(nextScreen);
  }, [sourceKey, processor]);

  // 대화는 새 메시지가 오면 맨 아래로
  useEffect(() => {
    const thread = threadRef.current;
    thread?.scrollTo({ top: thread.scrollHeight, behavior: "smooth" });
  }, [messages]);

  // 마지막이 사용자 입력이나 버튼 클릭이면 에이전트 응답을 기다리는 중
  const lastMessage = messages[messages.length - 1];
  const isWaiting = lastMessage?.role === "user" || lastMessage?.role === "system";
  const surface = screen ? processor.model.surfacesMap.get(screen.surfaceId) : undefined;
  const isReplayDone = isReplayMode && replayCount >= DEMO_SCRIPT.length && !isWaiting;

  const handleSendMessage = (text: string) => {
    const message = text.trim();
    if (!message) return;
    setDraft("");
    void sendToInbox({ type: "chat", text: message });
  };

  const handleSubmitChat = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    handleSendMessage(draft);
  };

  const handleClickRestart = () => window.location.reload();

  const renderComposer = () => {
    if (!isReplayMode) {
      return (
        <>
          {messages.length <= 1 ? (
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <Button
                  key={suggestion}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSendMessage(suggestion)}
                >
                  {suggestion}
                </Button>
              ))}
            </div>
          ) : null}
          <form className="flex gap-2" onSubmit={handleSubmitChat}>
            <div className="w-full">
              <Input
                aria-label="에이전트에게 보낼 요청"
                placeholder="어떤 화면이 필요하세요?"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={!draft.trim()}>
              보내기
            </Button>
          </form>
        </>
      );
    }

    // 재생 모드 안내와 진행 버튼
    if (isReplayDone) {
      return (
        <div className="a2uiReplayBar">
          <p>기록된 대화가 끝났습니다.</p>
          <Button type="button" variant="outline" size="sm" onClick={handleClickRestart}>
            처음부터 다시
          </Button>
        </div>
      );
    }
    if (isWaiting || !nextScriptLine) {
      return <p className="a2uiReplayBar">재생 모드: 기록된 응답을 보여 주는 중…</p>;
    }
    if (nextScriptLine.role === "user") {
      return (
        <div className="a2uiReplayBar">
          <p>재생 모드: 기록된 요청을 보냅니다.</p>
          <Button type="button" size="sm" onClick={advanceReplay}>
            “{nextScriptLine.text}” 보내기
          </Button>
        </div>
      );
    }
    return (
      <div className="a2uiReplayBar">
        <p>
          재생 모드: 오른쪽 화면에서 <strong>“{nextScriptLine.label ?? nextScriptLine.action}”</strong> 버튼을 눌러 보세요.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={advanceReplay}>
          건너뛰기
        </Button>
      </div>
    );
  };

  return (
    <div className="a2uiAppPage">
      <header className="a2uiThreadHeader">
        <h1>A2UI 대화 테스트{isReplayMode ? " (재생 모드)" : ""}</h1>
        <p>
          {isReplayMode
            ? "실제 에이전트(Claude)와 주고받은 대화를 기록해 다시 보여 줍니다. 화면 입력·검증은 실제로 동작합니다."
            : "요청하면 에이전트(Claude)가 오른쪽 화면을 만들고, 화면은 페이지처럼 바뀝니다."}
        </p>
      </header>

      <div className="a2uiAppLayout">
        <section className="a2uiAppChat" aria-label="대화">
          <div ref={threadRef} className="a2uiThread" aria-live="polite" data-chat-log>
            {messages.map((message, index) => (
              <div key={index} className="a2uiThreadRow" data-role={message.role}>
                {message.role === "agent" ? <span className="a2uiThreadAvatar">AI</span> : null}
                <p className="a2uiThreadBubble">{message.text}</p>
              </div>
            ))}
            {isWaiting ? (
              <div className="a2uiThreadRow" data-role="agent">
                <span className="a2uiThreadAvatar">AI</span>
                <p className="a2uiThreadBubble a2uiThreadTyping">응답을 만드는 중…</p>
              </div>
            ) : null}
          </div>
          <div className="a2uiThreadComposer">{renderComposer()}</div>
        </section>

        <section className="a2uiAppScreen" aria-label="화면" data-chat-surface>
          {surface && screen ? (
            <div key={screen.version} className="a2uiAppScreenInner">
              <A2uiSurface surface={surface} />
            </div>
          ) : (
            <p className="a2uiAppEmpty">요청하면 여기에 화면이 나옵니다.</p>
          )}
        </section>
      </div>
    </div>
  );
}

export default A2uiChat;
