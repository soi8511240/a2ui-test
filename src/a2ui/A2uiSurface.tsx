// A2UI v1.0 Basic Catalog 일부를 이 프로젝트의 공통 컴포넌트로 그리는 최소 렌더러 (테스트용)
import {
  Button,
  Card,
  CardContent,
  Checkbox,
  Input,
  Slider,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/ui";
import type { ReactNode } from "react";

import {
  getByPath,
  isPathValue,
  resolvePath,
  resolveValue,
} from "./a2uiStore";
import type {
  A2uiActionMessage,
  A2uiChildList,
  A2uiComponent,
  A2uiSurfaceState,
} from "./a2uiTypes";

type A2uiSurfaceProps = {
  surface: A2uiSurfaceState;
  onChangeData: (surfaceId: string, path: string, value: unknown) => void;
  onAction: (message: A2uiActionMessage) => void;
};

const JUSTIFY_CLASS: Record<string, string> = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  spaceBetween: "justify-between",
  spaceAround: "justify-around",
  spaceEvenly: "justify-evenly",
};

const ALIGN_CLASS: Record<string, string> = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
};

const BUTTON_VARIANT = {
  primary: "default",
  default: "outline",
  borderless: "text",
} as const;

function A2uiSurface({ surface, onChangeData, onAction }: A2uiSurfaceProps) {
  const { components, dataModel, surfaceId } = surface;

  const read = (value: unknown, scopePath: string) =>
    resolveValue(value, dataModel, scopePath);

  const write = (value: unknown, scopePath: string, next: unknown) => {
    if (!isPathValue(value)) return;
    onChangeData(surfaceId, resolvePath(value["@path"], scopePath), next);
  };

  const renderChildren = (
    children: A2uiChildList | undefined,
    scopePath: string
  ): ReactNode[] => {
    if (!children) return [];
    if (Array.isArray(children)) {
      return children.map((childId) => renderNode(childId, scopePath));
    }
    // 템플릿: 데이터 배열 항목마다 같은 컴포넌트를 반복
    const listPath = resolvePath(children.path, scopePath);
    const items = getByPath(dataModel, listPath);
    if (!Array.isArray(items)) return [];
    return items.map((_, index) =>
      renderNode(children.componentId, `${listPath}/${index}`)
    );
  };

  const renderNode = (id: string, scopePath: string): ReactNode => {
    const node = components[id];
    const key = `${scopePath}:${id}`;
    if (!node) {
      return (
        <p key={key} className="a2uiUnsupported">
          없는 컴포넌트 id: {id}
        </p>
      );
    }
    return renderComponent(node, scopePath, key);
  };

  const renderComponent = (
    node: A2uiComponent,
    scopePath: string,
    key: string
  ): ReactNode => {
    const props = node as Record<string, unknown>;

    switch (node.component) {
      case "Text": {
        const text = String(read(props.text, scopePath) ?? "");
        return props.variant === "caption" ? (
          <small key={key}>{text}</small>
        ) : (
          <p key={key}>{text}</p>
        );
      }

      case "Row":
      case "Column":
      case "List": {
        const isRow =
          node.component === "Row" ||
          (node.component === "List" && props.direction === "horizontal");
        const className = [
          "flex",
          isRow ? "flex-row flex-wrap gap-2" : "flex-col gap-4",
          JUSTIFY_CLASS[String(props.justify)] ?? "",
          ALIGN_CLASS[String(props.align)] ?? "",
        ].join(" ");
        return (
          <div key={key} className={className}>
            {renderChildren(props.children as A2uiChildList, scopePath)}
          </div>
        );
      }

      case "Card":
        return (
          <Card key={key}>
            <CardContent>
              {renderNode(String(props.child), scopePath)}
            </CardContent>
          </Card>
        );

      case "Divider":
        return <hr key={key} />;

      case "Image":
        return (
          <img
            key={key}
            src={String(read(props.url, scopePath) ?? "")}
            alt={String(read(props.description, scopePath) ?? "")}
          />
        );

      case "Button": {
        const variant =
          BUTTON_VARIANT[String(props.variant ?? "default") as keyof typeof BUTTON_VARIANT] ??
          "outline";
        const action = props.action as
          | { event?: { name: string; context?: Record<string, unknown> } }
          | undefined;

        const handleClickButton = () => {
          if (!action?.event) return;
          const context = Object.fromEntries(
            Object.entries(action.event.context ?? {}).map(([name, value]) => [
              name,
              read(value, scopePath),
            ])
          );
          onAction({
            version: "1.0",
            action: {
              name: action.event.name,
              surfaceId,
              sourceComponentId: node.id,
              timestamp: new Date().toISOString(),
              context,
            },
          });
        };

        return (
          <Button
            key={key}
            type="button"
            variant={variant}
            onClick={handleClickButton}
          >
            {renderNode(String(props.child), scopePath)}
          </Button>
        );
      }

      case "TextField": {
        const label = String(read(props.label, scopePath) ?? "");
        const value = String(read(props.value, scopePath) ?? "");
        const placeholder = props.placeholder
          ? String(read(props.placeholder, scopePath))
          : undefined;
        const inputId = `a2ui-${surfaceId}-${key}`;
        const field =
          props.variant === "longText" ? (
            <Textarea
              id={inputId}
              value={value}
              placeholder={placeholder}
              onChange={(e) => write(props.value, scopePath, e.target.value)}
            />
          ) : (
            <Input
              id={inputId}
              type={
                props.variant === "obscured"
                  ? "password"
                  : props.variant === "number"
                    ? "number"
                    : "text"
              }
              value={value}
              placeholder={placeholder}
              onChange={(e) => write(props.value, scopePath, e.target.value)}
            />
          );
        return (
          <div key={key} className="flex flex-col gap-2">
            <label htmlFor={inputId}>{label}</label>
            {field}
          </div>
        );
      }

      case "CheckBox":
        return (
          <Checkbox
            key={key}
            label={String(read(props.label, scopePath) ?? "")}
            checked={read(props.value, scopePath) === true}
            onCheckedChange={(checked) =>
              write(props.value, scopePath, checked === true)
            }
          />
        );

      case "Slider": {
        const value = Number(read(props.value, scopePath) ?? 0);
        return (
          <div key={key} className="flex flex-col gap-2">
            {props.label ? <span>{String(read(props.label, scopePath))}</span> : null}
            <Slider
              value={[value]}
              min={Number(props.min ?? 0)}
              max={Number(props.max ?? 100)}
              onValueChange={(next) => write(props.value, scopePath, next[0])}
            />
          </div>
        );
      }

      case "Tabs": {
        const tabs = (props.tabs as { title: unknown; child: string }[]) ?? [];
        return (
          <Tabs key={key} defaultValue="0">
            <TabsList>
              {tabs.map((tab, index) => (
                <TabsTrigger key={index} value={String(index)}>
                  {String(read(tab.title, scopePath) ?? "")}
                </TabsTrigger>
              ))}
            </TabsList>
            {tabs.map((tab, index) => (
              <TabsContent key={index} value={String(index)}>
                {renderNode(tab.child, scopePath)}
              </TabsContent>
            ))}
          </Tabs>
        );
      }

      default:
        return (
          <p key={key} className="a2uiUnsupported">
            미지원 컴포넌트: {node.component} (id: {node.id})
          </p>
        );
    }
  };

  if (!components.root) {
    return <p className="a2uiUnsupported">root 컴포넌트가 아직 없습니다.</p>;
  }
  return <>{renderNode("root", "/")}</>;
}

export { A2uiSurface };
