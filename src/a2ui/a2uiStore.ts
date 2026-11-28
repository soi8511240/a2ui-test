// A2UI 메시지를 받아 surface 상태(컴포넌트 목록 + 데이터 모델)를 만드는 순수 함수 모음
import type {
  A2uiMessage,
  A2uiPathValue,
  A2uiSurfaceState,
} from "./a2uiTypes";

// JSON Pointer("/a/b/0")를 키 배열로 변환
function parsePointer(path: string): string[] {
  if (!path || path === "/") return [];
  return path
    .replace(/^\//, "")
    .split("/")
    .map((key) => key.replace(/~1/g, "/").replace(/~0/g, "~"));
}

export function getByPath(data: unknown, path: string): unknown {
  return parsePointer(path).reduce<unknown>((acc, key) => {
    if (acc === null || acc === undefined) return undefined;
    return (acc as Record<string, unknown>)[key];
  }, data);
}

// 불변성을 유지하며 path 위치에 값을 넣음. value가 null이면 키 삭제
export function setByPath(
  data: Record<string, unknown>,
  path: string,
  value: unknown
): Record<string, unknown> {
  const keys = parsePointer(path);
  if (keys.length === 0) {
    return (value ?? {}) as Record<string, unknown>;
  }

  const update = (node: unknown, depth: number): unknown => {
    const key = keys[depth];
    const isArray = Array.isArray(node);
    const copy: Record<string, unknown> | unknown[] = isArray
      ? [...(node as unknown[])]
      : { ...((node as Record<string, unknown>) ?? {}) };
    const target = copy as Record<string, unknown>;

    if (depth === keys.length - 1) {
      if (value === null) delete target[key];
      else target[key] = value;
      return copy;
    }
    target[key] = update(target[key], depth + 1);
    return copy;
  };

  return update(data, 0) as Record<string, unknown>;
}

export function isPathValue(value: unknown): value is A2uiPathValue {
  return (
    typeof value === "object" &&
    value !== null &&
    "@path" in (value as Record<string, unknown>)
  );
}

// 템플릿 안에서는 상대 경로("name")를 항목 경로("/employees/0") 기준으로 풀어 줌
export function resolvePath(path: string, scopePath: string): string {
  if (path.startsWith("/")) return path;
  return `${scopePath.replace(/\/$/, "")}/${path}`;
}

export function resolveValue(
  value: unknown,
  dataModel: Record<string, unknown>,
  scopePath: string
): unknown {
  if (isPathValue(value)) {
    return getByPath(dataModel, resolvePath(value["@path"], scopePath));
  }
  return value;
}

export type A2uiSurfaces = Record<string, A2uiSurfaceState>;

export function applyMessage(
  surfaces: A2uiSurfaces,
  message: A2uiMessage
): A2uiSurfaces {
  if ("createSurface" in message) {
    const { surfaceId, components = [], dataModel = {} } = message.createSurface;
    return {
      ...surfaces,
      [surfaceId]: {
        surfaceId,
        components: Object.fromEntries(components.map((c) => [c.id, c])),
        dataModel,
      },
    };
  }

  if ("updateComponents" in message) {
    const { surfaceId, components } = message.updateComponents;
    const surface = surfaces[surfaceId];
    if (!surface) throw new Error(`없는 surface: ${surfaceId}`);
    return {
      ...surfaces,
      [surfaceId]: {
        ...surface,
        components: {
          ...surface.components,
          ...Object.fromEntries(components.map((c) => [c.id, c])),
        },
      },
    };
  }

  if ("updateDataModel" in message) {
    const { surfaceId, path = "/", value } = message.updateDataModel;
    const surface = surfaces[surfaceId];
    if (!surface) throw new Error(`없는 surface: ${surfaceId}`);
    return {
      ...surfaces,
      [surfaceId]: {
        ...surface,
        dataModel: setByPath(surface.dataModel, path, value),
      },
    };
  }

  if ("deleteSurface" in message) {
    const next = { ...surfaces };
    delete next[message.deleteSurface.surfaceId];
    return next;
  }

  throw new Error("알 수 없는 메시지 형식");
}

// JSONL(한 줄에 메시지 하나) 문자열을 메시지 배열로 변환
export function parseJsonl(text: string): A2uiMessage[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line) as A2uiMessage;
      } catch {
        throw new Error(`${index + 1}번째 메시지 JSON 오류`);
      }
    });
}
