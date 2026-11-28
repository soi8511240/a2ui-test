import { A2uiSurface } from "@/a2ui/A2uiSurface";
import { SAMPLE_JSONL } from "@/a2ui/a2uiSample";
import {
  applyMessage,
  parseJsonl,
  setByPath,
  type A2uiSurfaces,
} from "@/a2ui/a2uiStore";
import type { A2uiActionMessage } from "@/a2ui/a2uiTypes";
import { Button, Textarea } from "@/components/ui";
import { useState } from "react";

function buildSurfaces(text: string): {
  surfaces: A2uiSurfaces;
  error: string;
} {
  try {
    return {
      surfaces: parseJsonl(text).reduce(applyMessage, {} as A2uiSurfaces),
      error: "",
    };
  } catch (e) {
    return { surfaces: {}, error: (e as Error).message };
  }
}

function A2uiTest() {
  const [jsonl, setJsonl] = useState(SAMPLE_JSONL);
  const [{ surfaces, error }, setResult] = useState(() =>
    buildSurfaces(SAMPLE_JSONL)
  );
  const [actionLog, setActionLog] = useState<A2uiActionMessage[]>([]);

  const handleClickRender = () => {
    setResult(buildSurfaces(jsonl));
    setActionLog([]);
  };

  const handleChangeData = (surfaceId: string, path: string, value: unknown) => {
    setResult((prev) => ({
      ...prev,
      surfaces: {
        ...prev.surfaces,
        [surfaceId]: {
          ...prev.surfaces[surfaceId],
          dataModel: setByPath(prev.surfaces[surfaceId].dataModel, path, value),
        },
      },
    }));
  };

  const handleSendAction = (message: A2uiActionMessage) => {
    setActionLog((prev) => [message, ...prev]);
  };

  return (
    <div className="flex flex-col gap-6 p-6">
      <h1>A2UI 렌더링 테스트</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-2">
          <h2>에이전트 메시지 (JSONL)</h2>
          <Textarea
            aria-label="A2UI 메시지"
            rows={18}
            value={jsonl}
            onChange={(e) => setJsonl(e.target.value)}
          />
          <div className="flex gap-2">
            <Button type="button" onClick={handleClickRender}>
              다시 렌더링
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setJsonl(SAMPLE_JSONL)}
            >
              샘플로 되돌리기
            </Button>
          </div>
          {error ? <p role="alert">오류: {error}</p> : null}
        </section>

        <section className="flex flex-col gap-2">
          <h2>렌더링 결과</h2>
          {Object.values(surfaces).map((surface) => (
            <A2uiSurface
              key={surface.surfaceId}
              surface={surface}
              onChangeData={handleChangeData}
              onAction={handleSendAction}
            />
          ))}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-2">
          <h2>에이전트로 보낸 action</h2>
          <pre className="a2uiCode">
            {actionLog.length
              ? actionLog.map((m) => JSON.stringify(m, null, 2)).join("\n\n")
              : "버튼을 누르면 여기에 표시됩니다."}
          </pre>
        </section>
        <section className="flex flex-col gap-2">
          <h2>데이터 모델</h2>
          <pre className="a2uiCode">
            {JSON.stringify(
              Object.fromEntries(
                Object.values(surfaces).map((s) => [s.surfaceId, s.dataModel])
              ),
              null,
              2
            )}
          </pre>
        </section>
      </div>
    </div>
  );
}

export default A2uiTest;
