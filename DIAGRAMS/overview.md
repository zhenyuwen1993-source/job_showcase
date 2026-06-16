# Portfolio Diagrams (Mermaid)

可在支持 Mermaid 的查看器(GitHub / VS Code 插件 / mermaid.live)中渲染。

---

## 1. 作品集全景:8 个章节如何组合成一套 Agent 系统能力

```mermaid
mindmap
  root((Agent 系统工程<br/>作品集))
    01 多智能体架构
      Supervisor→Specialist
      何时拆分/路由
      上下文隔离
    02 记忆与上下文工程
      三层上下文
      结构化持久记忆
      用前先验证(age-aware)
    03 知识库即代码
      技术/业务/测试 三层文档
      与生产同步
    04 工具使用与编排
      200+ 工具的懒加载
      MCP 集成
    05 反馈闭环 / in-context RL
      用户纠正→记忆→召回
      无需改参数的行为更新
    06 自动化流水线
      端到端测试流水线
      聊天记录挖掘
    07 测试数据管理
      账号池作为唯一真源
    08 结果与指标
      匿名但真实的数字
```

---

## 2. 核心架构:Supervisor → Specialist(第 01 章)

```mermaid
flowchart TD
    U[用户请求] --> S{Supervisor<br/>轻量路由器<br/>无业务逻辑}
    S -->|意图: 排查| A[Specialist A<br/>On-call 诊断]
    S -->|意图: 验证场景| B[Specialist B<br/>测试流水线]
    S -->|意图: 文档| C[Specialist C<br/>文档生成]
    A --> TA[工具集: RPC / 日志]
    B --> TB[工具集: UI自动化 / 设备farm]
    C --> TC[工具集: 文档生成 / 搜索]
    A -.返回 1KB 解释,非原始JSON.-> S
    B -.结构化结果.-> S
    C -.结构化结果.-> S
```

---

## 3. 反馈闭环:把"用户纠正"变成永久行为(第 05 章 + 第 02 章)

```mermaid
flowchart LR
    C[用户纠正<br/>不,这样做] --> M[写入结构化记忆<br/>+ age 时间戳]
    M --> R[下次相关任务<br/>召回记忆]
    R --> V{用前验证<br/>记忆是否过期?}
    V -->|新鲜| ACT[按记忆行动]
    V -->|陈旧| RV[重新核实再行动]
    ACT --> C
    RV --> C
```

---

## 4. 三层上下文加载 + 工具懒加载(第 02 / 04 章)

```mermaid
flowchart TB
    REQ[到来的任务] --> L1[第1层: 始终在场<br/>身份/偏好/索引]
    REQ --> L2[第2层: 按相关性召回<br/>记忆文件]
    REQ --> L3[第3层: 按需拉取<br/>原始数据/大文档]

    subgraph Tools[工具: 200+ 规模]
      CAT[只加载工具目录<br/>名字+一行说明] -->|匹配到需要时| SCH[再拉取完整 schema]
    end
    L3 --> Tools
```
