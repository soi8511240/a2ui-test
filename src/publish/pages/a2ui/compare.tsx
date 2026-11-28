// 같은 A2UI v1.0 메시지를 자체 렌더러와 공식 @a2ui/react 렌더러로 나란히 그려 비교하는 테스트 페이지
import { A2uiSurface as OurSurface } from "@/a2ui/A2uiSurface";
import { SAMPLE_JSONL } from "@/a2ui/a2uiSample";
import {
  applyMessage,
  parseJsonl,
  setByPath,
  type A2uiSurfaces,
} from "@/a2ui/a2uiStore";
import { A2uiSurface as OfficialSurface, type ReactCatalogComponent } from "@a2ui/react";
import { MessageProcessor, type ActionPayload, type SurfaceModel } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { useEffect, useState } from "react";

const SAMPLE_MESSAGES = parseJsonl(SAMPLE_JSONL);

function OurRenderer() {
  const [surfaces, setSurfaces] = useState<A2uiSurfaces>(() =>
    SAMPLE_MESSAGES.reduce(applyMessage, {} as A2uiSurfaces)
  );
  const [lastAction, setLastAction] = useState<unknown>(null);

  const handleChangeData = (surfaceId: string, path: string, value: unknown) => {
    setSurfaces((prev) => ({
      ...prev,
      [surfaceId]: {
        ...prev[surfaceId],
        dataModel: setByPath(prev[surfaceId].dataModel, path, value),
      },
    }));
  };

  return (
    <div className="flex flex-col gap-4">
      {Object.values(surfaces).map((surface) => (
        <OurSurface
          key={surface.surfaceId}
          surface={surface}
          onChangeData={handleChangeData}
          onAction={(message) => setLastAction(message)}
        />
      ))}
      <ResultBox
        action={lastAction}
        dataModel={surfaces.signup?.dataModel ?? null}
      />
    </div>
  );
}

function OfficialRenderer() {
  const [lastAction, setLastAction] = useState<ActionPayload | null>(null);
  const [error, setError] = useState("");
  const [processor] = useState(() => {
    const p = new MessageProcessor<ReactCatalogComponent>([basicCatalog], (action) =>
      setLastAction(action)
    );
    try {
      p.processMessages(SAMPLE_MESSAGES as never);
    } catch (e) {
      // 렌더 중 setState를 피하려고 다음 틱에 기록
      queueMicrotask(() => setError((e as Error).message));
    }
    return p;
  });
  const [surfaces, setSurfaces] = useState<SurfaceModel<ReactCatalogComponent>[]>(() =>
    Array.from(processor.model.surfacesMap.values())
  );
  const [dataModel, setDataModel] = useState<unknown>(() =>
    surfaces[0]?.dataModel.get("/")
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

  useEffect(() => {
    const surface = surfaces[0];
    if (!surface) return;
    const sub = surface.dataModel.subscribe("/", (value) =>
      setDataModel(structuredClone(value))
    );
    return () => sub.unsubscribe();
  }, [surfaces]);

  return (
    <div className="flex flex-col gap-4">
      {error ? <p role="alert">처리 오류: {error}</p> : null}
      {surfaces.map((surface) => (
        <OfficialSurface key={surface.id} surface={surface} />
      ))}
      <ResultBox action={lastAction} dataModel={dataModel} />
    </div>
  );
}

function ResultBox({ action, dataModel }: { action: unknown; dataModel: unknown }) {
  return (
    <>
      <h3>보낸 action</h3>
      <pre className="a2uiCode">
        {action ? JSON.stringify(action, null, 2) : "버튼을 누르면 표시됩니다."}
      </pre>
      <h3>데이터 모델</h3>
      <pre className="a2uiCode">{JSON.stringify(dataModel, null, 2)}</pre>
    </>
  );
}

function A2uiCompare() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <h1>A2UI 렌더러 비교 (같은 v1.0 메시지)</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-2" data-renderer="ours">
          <h2>자체 렌더러 (우리 공통 컴포넌트)</h2>
          <OurRenderer />
        </section>
        <section className="flex flex-col gap-2" data-renderer="official">
          <h2>공식 렌더러 (@a2ui/react 0.16.1 + basic catalog v1)</h2>
          <OfficialRenderer />
        </section>
      </div>
    </div>
  );
}

export default A2uiCompare;
