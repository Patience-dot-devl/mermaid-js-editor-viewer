export interface Template {
  id: string
  name: string
  code: string
}

export const templates: Template[] = [
  {
    id: 'flowchart',
    name: 'Flowchart',
    code: `flowchart TD
    A[Start] --> B{Is it working?}
    B -- Yes --> C[Great!]
    B -- No --> D[Debug]
    D --> B
    C --> E[Ship it]`,
  },
  {
    id: 'sequence',
    name: 'Sequence Diagram',
    code: `sequenceDiagram
    participant U as User
    participant A as App
    participant S as Server
    U->>A: Click button
    A->>S: POST /api/action
    S-->>A: 200 OK
    A-->>U: Show result`,
  },
  {
    id: 'class',
    name: 'Class Diagram',
    code: `classDiagram
    class Animal {
      +String name
      +int age
      +makeSound() void
    }
    class Dog {
      +fetch() void
    }
    class Cat {
      +scratch() void
    }
    Animal <|-- Dog
    Animal <|-- Cat`,
  },
  {
    id: 'state',
    name: 'State Diagram',
    code: `stateDiagram-v2
    [*] --> Idle
    Idle --> Loading: fetch
    Loading --> Success: ok
    Loading --> Error: fail
    Success --> Idle: reset
    Error --> Idle: retry
    Success --> [*]`,
  },
  {
    id: 'er',
    name: 'Entity Relationship',
    code: `erDiagram
    CUSTOMER ||--o{ ORDER : places
    ORDER ||--|{ LINE_ITEM : contains
    CUSTOMER {
      string name
      string email
    }
    ORDER {
      int id
      date created
    }`,
  },
  {
    id: 'gantt',
    name: 'Gantt Chart',
    code: `gantt
    title Project Timeline
    dateFormat YYYY-MM-DD
    section Planning
    Research      :a1, 2024-01-01, 7d
    Spec          :a2, after a1, 5d
    section Build
    Implement     :b1, after a2, 14d
    Test          :b2, after b1, 7d`,
  },
  {
    id: 'pie',
    name: 'Pie Chart',
    code: `pie title Favorite Languages
    "TypeScript" : 45
    "Python" : 30
    "Rust" : 15
    "Go" : 10`,
  },
  {
    id: 'mindmap',
    name: 'Mindmap',
    code: `mindmap
  root((Mermaid))
    Diagrams
      Flowchart
      Sequence
      Class
    Features
      Themes
      Export
    Uses
      Docs
      Slides`,
  },
  {
    id: 'gitgraph',
    name: 'Git Graph',
    code: `gitGraph
    commit
    branch develop
    checkout develop
    commit
    commit
    checkout main
    merge develop
    commit`,
  },
  {
    id: 'journey',
    name: 'User Journey',
    code: `journey
    title My Working Day
    section Morning
      Wake up: 3: Me
      Coffee: 5: Me
    section Work
      Code: 4: Me
      Meetings: 2: Me, Team`,
  },
]
