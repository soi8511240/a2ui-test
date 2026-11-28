// A2UI v1.0 메시지 타입 (테스트용 최소 정의)
// 참고: https://a2ui.org/specification/v1.0-a2ui/

export type A2uiPathValue = { "@path": string };
export type A2uiDynamic<T> = T | A2uiPathValue;

export type A2uiChildList =
  | string[]
  | { path: string; componentId: string };

export type A2uiComponent = {
  id: string;
  component: string;
  [prop: string]: unknown;
};

export type A2uiMessage =
  | {
      version: "1.0";
      createSurface: {
        surfaceId: string;
        catalogId?: string;
        components?: A2uiComponent[];
        dataModel?: Record<string, unknown>;
      };
    }
  | {
      version: "1.0";
      updateComponents: { surfaceId: string; components: A2uiComponent[] };
    }
  | {
      version: "1.0";
      updateDataModel: { surfaceId: string; path?: string; value: unknown };
    }
  | { version: "1.0"; deleteSurface: { surfaceId: string } };

// 렌더러 → 에이전트로 보내는 action 메시지
export type A2uiActionMessage = {
  version: "1.0";
  action: {
    name: string;
    surfaceId: string;
    sourceComponentId: string;
    timestamp: string;
    context: Record<string, unknown>;
  };
};

export type A2uiSurfaceState = {
  surfaceId: string;
  components: Record<string, A2uiComponent>;
  dataModel: Record<string, unknown>;
};
