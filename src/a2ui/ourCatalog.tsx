/* eslint-disable react-refresh/only-export-components -- 카탈로그 객체를 내보내는 파일 (테스트용) */
// 공식 A2UI 처리기(검증·바인딩) + 우리 공통 컴포넌트(모양)를 묶은 커스텀 카탈로그 (테스트용)
// 스키마는 basic catalog v1의 것을 그대로 써서 같은 JSON·같은 검증 규칙을 유지합니다.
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
import { createComponentImplementation, type ReactCatalogComponent } from "@a2ui/react";
import { Catalog } from "@a2ui/web_core";
import {
  BASIC_FUNCTIONS,
  ButtonApi,
  CardApi,
  CheckBoxApi,
  ColumnApi,
  DividerApi,
  ImageApi,
  ListApi,
  RowApi,
  SliderApi,
  TabsApi,
  TextApi,
  TextFieldApi,
  basicCatalog,
} from "@a2ui/web_core/catalogs/basic/v1";
import { useId, useState, type ReactNode } from "react";

type ChildRef = string | { id: string; basePath?: string };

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

function renderChildList(
  children: ChildRef[] | undefined,
  buildChild: (id: string, basePath?: string) => ReactNode
) {
  return (children ?? []).map((child, index) =>
    typeof child === "string" ? (
      <Slot key={child}>{buildChild(child)}</Slot>
    ) : (
      <Slot key={`${child.basePath ?? ""}:${child.id}:${index}`}>
        {buildChild(child.id, child.basePath)}
      </Slot>
    )
  );
}

// key를 붙이기 위한 빈 래퍼
function Slot({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

function layoutClass(
  isRow: boolean,
  justify: unknown,
  align: unknown
): string {
  return [
    "flex",
    isRow ? "flex-row flex-wrap gap-2" : "flex-col gap-4",
    JUSTIFY_CLASS[String(justify)] ?? "",
    ALIGN_CLASS[String(align)] ?? "",
  ].join(" ");
}

const OurText = createComponentImplementation(TextApi, ({ props }) =>
  props.variant === "caption" ? (
    <small>{props.text}</small>
  ) : (
    <p>{props.text}</p>
  )
);

const OurRow = createComponentImplementation(RowApi, ({ props, buildChild }) => (
  <div className={layoutClass(true, props.justify, props.align)}>
    {renderChildList(props.children as ChildRef[], buildChild)}
  </div>
));

const OurColumn = createComponentImplementation(
  ColumnApi,
  ({ props, buildChild }) => (
    <div className={layoutClass(false, props.justify, props.align)}>
      {renderChildList(props.children as ChildRef[], buildChild)}
    </div>
  )
);

const OurList = createComponentImplementation(ListApi, ({ props, buildChild }) => (
  <div className={layoutClass(props.direction === "horizontal", undefined, props.align)}>
    {renderChildList(props.children as ChildRef[], buildChild)}
  </div>
));

const OurCard = createComponentImplementation(CardApi, ({ props, buildChild }) => (
  <Card>
    <CardContent>{buildChild(String(props.child))}</CardContent>
  </Card>
));

const OurDivider = createComponentImplementation(DividerApi, () => <hr />);

const OurImage = createComponentImplementation(ImageApi, ({ props }) => (
  <img src={props.url ?? ""} alt={props.description ?? ""} />
));

const OurButton = createComponentImplementation(
  ButtonApi,
  ({ props, buildChild }) => (
    <Button
      type="button"
      variant={
        BUTTON_VARIANT[(props.variant ?? "default") as keyof typeof BUTTON_VARIANT]
      }
      disabled={props.isValid === false}
      onClick={() => {
        void props.action?.();
      }}
    >
      {buildChild(String(props.child))}
    </Button>
  )
);

const OurTextField = createComponentImplementation(
  TextFieldApi,
  ({ props, accessibilityRef, validationErrorsRef }) => {
    const inputId = useId();
    // 입력하거나 칸을 벗어나기 전에는 오류 상태를 보이지 않음.
    // 빨간 테두리는 처리기가 accessibilityRef 요소에 붙이는 aria-invalid로 생기므로
    // 건드리기 전에는 ref를 연결하지 않음 (라벨은 <label htmlFor>로 연결됨)
    const [isTouched, setIsTouched] = useState(false);
    const fieldRef = isTouched ? accessibilityRef : undefined;
    const value = String(props.value ?? "");
    const handleChangeValue = (next: string) => {
      setIsTouched(true);
      props.setValue?.(next);
    };
    const handleBlurField = () => setIsTouched(true);
    return (
      <div className="flex flex-col gap-2">
        <label htmlFor={inputId}>{props.label}</label>
        {props.variant === "longText" ? (
          <Textarea
            id={inputId}
            ref={fieldRef}
            value={value}
            placeholder={props.placeholder ?? undefined}
            onChange={(e) => handleChangeValue(e.target.value)}
            onBlur={handleBlurField}
          />
        ) : (
          <Input
            id={inputId}
            ref={fieldRef}
            onBlur={handleBlurField}
            type={
              props.variant === "obscured"
                ? "password"
                : props.variant === "number"
                  ? "number"
                  : "text"
            }
            value={value}
            placeholder={props.placeholder ?? undefined}
            onChange={(e) => handleChangeValue(e.target.value)}
          />
        )}
        {isTouched && props.validationErrors?.length ? (
          <small ref={validationErrorsRef} role="alert">
            {props.validationErrors.join(" ")}
          </small>
        ) : null}
      </div>
    );
  }
);

const OurCheckBox = createComponentImplementation(CheckBoxApi, ({ props }) => (
  <Checkbox
    label={props.label}
    checked={props.value === true}
    onCheckedChange={(checked) => props.setValue?.(checked === true)}
  />
));

const OurSlider = createComponentImplementation(SliderApi, ({ props }) => (
  <div className="flex flex-col gap-2">
    {props.label ? <span>{props.label}</span> : null}
    <Slider
      value={[Number(props.value ?? 0)]}
      min={Number(props.min ?? 0)}
      max={Number(props.max ?? 100)}
      onValueChange={(next) => props.setValue?.(next[0])}
    />
  </div>
));

const OurTabs = createComponentImplementation(TabsApi, ({ props, buildChild }) => {
  const tabs = (props.tabs ?? []) as { title?: string; child: string }[];
  return (
    <Tabs defaultValue="0">
      <TabsList>
        {tabs.map((tab, index) => (
          <TabsTrigger key={index} value={String(index)}>
            {tab.title}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((tab, index) => (
        <TabsContent key={index} value={String(index)}>
          {buildChild(String(tab.child))}
        </TabsContent>
      ))}
    </Tabs>
  );
});

// 같은 샘플 JSON(catalogId = basic v1)을 그대로 받기 위해 basic catalog id를 재사용.
// 실제로 쓸 때는 우리 카탈로그 전용 id를 정하고 에이전트에게 그 id를 알려 줘야 함.
export const ourCatalog = new Catalog<ReactCatalogComponent>(
  basicCatalog.id,
  "1.0",
  [
    OurText,
    OurRow,
    OurColumn,
    OurList,
    OurCard,
    OurDivider,
    OurImage,
    OurButton,
    OurTextField,
    OurCheckBox,
    OurSlider,
    OurTabs,
  ],
  BASIC_FUNCTIONS
);
