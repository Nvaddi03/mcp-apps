flowchart LR

%% INPUT LAYER
A[Source Agent Framework]

subgraph Supported Frameworks
A1[LangGraph Agents]
A2[CrewAI Agents]
A3[AutoGen Agents]
A4[Semantic Kernel Agents]
A5[OpenAI Assistants]
A6[Custom Enterprise Agents]
end

A1 --> A
A2 --> A
A3 --> A
A4 --> A
A5 --> A
A6 --> A


%% PARSER LAYER
subgraph Agent Parsing Layer
B1[Framework Detection Engine]
B2[Agent Structure Parser]
B3[Workflow Graph Extractor]
B4[Prompt Extractor]
B5[Tool Extractor]
B6[Memory Extractor]
end

A --> B1
B1 --> B2
B2 --> B3
B2 --> B4
B2 --> B5
B2 --> B6


%% INTERMEDIATE REPRESENTATION
subgraph Universal Agent Representation
C1[NADL Compiler]
C2[Workflow Graph Model]
C3[Agent Role Definition]
C4[Tool Schema Model]
C5[Prompt Template Model]
C6[Memory Configuration Model]
end

B3 --> C2
B4 --> C5
B5 --> C4
B6 --> C6
B2 --> C1
C1 --> C2
C1 --> C3


%% TRANSLATION LAYER
subgraph Migration Translation Engine
D1[Workflow Translation Engine]
D2[Agent Role Mapping]
D3[Execution Logic Converter]
D4[Multi-Agent Coordination Mapper]
end

C2 --> D1
C3 --> D2
D1 --> D3
D2 --> D4


%% TOOL & PROMPT MAPPING
subgraph Compatibility Mapping Engine
E1[Tool Mapping Engine]
E2[Prompt Conversion Engine]
E3[API Compatibility Checker]
E4[Tool Capability Validator]
end

C4 --> E1
C5 --> E2
E1 --> E3
E3 --> E4


%% MEMORY MIGRATION
subgraph Memory Migration Engine
F1[Conversation Memory Converter]
F2[Vector Memory Migration]
F3[Knowledge Store Mapping]
F4[Context Window Adapter]
end

C6 --> F1
F1 --> F2
F2 --> F3
F3 --> F4


%% VALIDATION ENGINE
subgraph Migration Validation Engine
G1[Workflow Integrity Checker]
G2[Execution Simulator]
G3[Test Scenario Runner]
G4[Output Comparator]
G5[Migration Confidence Scorer]
end

D4 --> G1
E4 --> G1
F4 --> G1

G1 --> G2
G2 --> G3
G3 --> G4
G4 --> G5


%% TARGET GENERATION
subgraph Target Agent Generator
H1[Target Framework Adapter]
H2[Agent Code Generator]
H3[Workflow Builder]
H4[Deployment Package Builder]
end

G5 --> H1
H1 --> H2
H2 --> H3
H3 --> H4


%% OUTPUT
subgraph Target Frameworks
I1[LangGraph Agent]
I2[CrewAI Agent]
I3[AutoGen Agent]
I4[Semantic Kernel Agent]
I5[OpenAI Assistant]
end

H4 --> I1
H4 --> I2
H4 --> I3
H4 --> I4
H4 --> I5


%% REPORTING
subgraph Migration Observability
J1[Migration Report Generator]
J2[Compatibility Report]
J3[Error Diagnostics]
J4[Migration Recommendations]
end

G5 --> J1
J1 --> J2
J1 --> J3
J1 --> J4