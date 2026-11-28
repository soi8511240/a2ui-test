// 에이전트가 보냈다고 가정한 A2UI v1.0 메시지 (JSONL, 한 줄에 하나)
const CATALOG_ID =
  "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";

const SAMPLE_MESSAGES = [
  {
    version: "1.0",
    createSurface: {
      surfaceId: "signup",
      catalogId: CATALOG_ID,
      dataModel: {
        signup: { name: "", email: "", agree: false, memo: "" },
        team: [
          { name: "김기획", role: "기획" },
          { name: "이디자인", role: "디자인" },
          { name: "박퍼블", role: "퍼블리싱" },
        ],
      },
    },
  },
  {
    version: "1.0",
    updateComponents: {
      surfaceId: "signup",
      components: [
        { id: "root", component: "Card", child: "body" },
        {
          id: "body",
          component: "Column",
          children: ["title", "desc", "tabs", "divider", "actions"],
        },
        { id: "title", component: "Text", text: "회원 가입 (A2UI 테스트)" },
        {
          id: "desc",
          component: "Text",
          variant: "caption",
          text: "에이전트가 보낸 JSON을 이 프로젝트의 공통 컴포넌트로 그린 화면입니다.",
        },
        {
          id: "tabs",
          component: "Tabs",
          tabs: [
            { title: "입력", child: "formCol" },
            { title: "팀 목록", child: "teamList" },
          ],
        },
        {
          id: "formCol",
          component: "Column",
          children: ["nameField", "emailField", "memoField", "agreeBox"],
        },
        {
          id: "nameField",
          component: "TextField",
          label: "이름",
          placeholder: "홍길동",
          value: { "@path": "/signup/name" },
        },
        {
          id: "emailField",
          component: "TextField",
          label: "이메일",
          placeholder: "example@company.com",
          value: { "@path": "/signup/email" },
        },
        {
          id: "memoField",
          component: "TextField",
          label: "메모",
          variant: "longText",
          value: { "@path": "/signup/memo" },
        },
        {
          id: "agreeBox",
          component: "CheckBox",
          label: "약관에 동의합니다",
          value: { "@path": "/signup/agree" },
        },
        {
          id: "teamList",
          component: "List",
          children: { path: "/team", componentId: "teamItem" },
        },
        {
          id: "teamItem",
          component: "Row",
          justify: "spaceBetween",
          children: ["teamName", "teamRole"],
        },
        { id: "teamName", component: "Text", text: { "@path": "name" } },
        {
          id: "teamRole",
          component: "Text",
          variant: "caption",
          text: { "@path": "role" },
        },
        { id: "divider", component: "Divider" },
        {
          id: "actions",
          component: "Row",
          justify: "end",
          children: ["cancelBtn", "submitBtn"],
        },
        {
          id: "cancelBtn",
          component: "Button",
          child: "cancelLabel",
          action: { event: { name: "cancelSignup" } },
        },
        { id: "cancelLabel", component: "Text", text: "취소" },
        {
          id: "submitBtn",
          component: "Button",
          variant: "primary",
          child: "submitLabel",
          action: {
            event: {
              name: "submitSignup",
              context: {
                name: { "@path": "/signup/name" },
                email: { "@path": "/signup/email" },
                agree: { "@path": "/signup/agree" },
              },
            },
          },
        },
        { id: "submitLabel", component: "Text", text: "가입하기" },
      ],
    },
  },
  {
    version: "1.0",
    updateDataModel: {
      surfaceId: "signup",
      path: "/signup/name",
      value: "에이전트가 채운 이름",
    },
  },
];

export const SAMPLE_JSONL = SAMPLE_MESSAGES.map((message) =>
  JSON.stringify(message)
).join("\n");
