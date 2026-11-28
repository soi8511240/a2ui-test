// Claude가 에이전트(LLM) 역할로 쓴 A2UI v1.0 메시지(src/a2ui/agent/*.jsonl)를
// 공식 처리기 + 우리 커스텀 카탈로그로 그리는 테스트 페이지.
// 파일에 줄이 추가되면 HMR로 새 줄만 처리합니다 (서버 스트리밍 대신).
import { ourCatalog } from "@/a2ui/ourCatalog";
import { Button } from "@/components/ui";
import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import {
  MessageProcessor,
  type ActionPayload,
  type SurfaceModel,
} from "@a2ui/web_core";
import { useEffect, useRef, useState } from "react";

const AGENT_FILES = import.meta.glob<string>("/src/a2ui/agent/*.jsonl", {
  query: "?raw",
  import: "default",
  eager: true,
});

const SCENARIOS = Object.keys(AGENT_FILES)
  .map((path) => path.replace("/src/a2ui/agent/", "").replace(".jsonl", ""))
  .sort();

type LogItem = { time: string; kind: "수신" | "오류" | "action"; text: string };

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function nowTime() {
  return new Date().toLocaleTimeString("ko-KR", { hour12: false });
}

function AgentRunner({ scenario }: { scenario: string }) {
  const fileText = AGENT_FILES[`/src/a2ui/agent/${scenario}.jsonl`] ?? "";
  const [log, setLog] = useState<LogItem[]>([]);
  const [surfaces, setSurfaces] = useState<SurfaceModel<ReactCatalogComponent>[]>([]);
  const processedLinesRef = useRef<string[]>([]);

  const [processor] = useState(
    () =>
      new MessageProcessor<ReactCatalogComponent>([ourCatalog], (action: ActionPayload) => {
        // 에이전트에게 보낼 메시지. Claude가 화면에서 읽어 다음 응답을 씀
        const message = { version: "1.0", action };
        setLog((prev) => [
          ...prev,
          { time: nowTime(), kind: "action", text: JSON.stringify(message) },
        ]);
      })
  );

  useEffect(() => {
    const sync = () =>
      setSurfaces(Array.from(processor.model.surfacesMap.values()));
    const createdSub = processor.onSurfaceCreated(sync);
    const deletedSub = processor.onSurfaceDeleted(sync);
    return () => {
      createdSub.unsubscribe();
      deletedSub.unsubscribe();
    };
  }, [processor]);

  // 파일 내용이 바뀌면 이전에 처리한 줄 다음부터만 처리
  useEffect(() => {
    const lines = splitLines(fileText);
    const prev = processedLinesRef.current;
    const isAppend = prev.every((line, i) => lines[i] === line);
    if (!isAppend) {
      // 외부(파일) 변경을 처리기에 반영하는 동기화 effect라 의도된 setState
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLog((items) => [
        ...items,
        { time: nowTime(), kind: "오류", text: "파일 앞부분이 바뀌었습니다. 새로고침하세요." },
      ]);
      return;
    }
    const newLines = lines.slice(prev.length);
    processedLinesRef.current = lines;

    const newItems: LogItem[] = [];
    newLines.forEach((line) => {
      try {
        processor.processMessages([JSON.parse(line)]);
        newItems.push({ time: nowTime(), kind: "수신", text: line });
      } catch (e) {
        newItems.push({
          time: nowTime(),
          kind: "오류",
          text: `${(e as Error).message}\n← ${line.slice(0, 200)}`,
        });
      }
    });
    if (newItems.length) setLog((items) => [...items, ...newItems]);
    setSurfaces(Array.from(processor.model.surfacesMap.values()));
  }, [fileText, processor]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="flex flex-col gap-4" data-agent-surface={scenario}>
        <h2>화면</h2>
        {surfaces.length === 0 ? <p>에이전트 메시지를 기다리는 중…</p> : null}
        {surfaces.map((surface) => (
          <A2uiSurface key={surface.id} surface={surface} />
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <h2>메시지 기록</h2>
        <ol className="a2uiCode" data-agent-log={scenario}>
          {log.map((item, index) => (
            <li key={index} data-kind={item.kind}>
              [{item.time}] {item.kind}: {item.text}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function A2uiAgent() {
  const [scenario, setScenario] = useState(SCENARIOS[0] ?? "");

  return (
    <div className="flex flex-col gap-6 p-6">
      <h1>A2UI 에이전트 테스트 (Claude = 에이전트)</h1>
      <div className="flex gap-2">
        {SCENARIOS.map((name) => (
          <Button
            key={name}
            type="button"
            variant={name === scenario ? "default" : "outline"}
            onClick={() => setScenario(name)}
          >
            {name}
          </Button>
        ))}
      </div>
      {scenario ? (
        <AgentRunner key={scenario} scenario={scenario} />
      ) : (
        <p>src/a2ui/agent/ 에 .jsonl 파일이 없습니다.</p>
      )}
    </div>
  );
}

export default A2uiAgent;
