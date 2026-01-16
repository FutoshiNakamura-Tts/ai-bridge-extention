# AI Bridge Extension: Future Roadmap

Following the completion of v1.1.4 (Error Detection), the following features are proposed to further enhance the autonomy and capabilities of the AI agent.

## 1. Kernel Lifecycle Management
**Goal**: Enable the AI to recover from irrecoverable states (infinite loops, memory exhaustion) without user intervention.

- [ ] **Restart Kernel**: `notebook.restart-kernel` - Clears all variables and resets the environment.
- [ ] **Interrupt Kernel**: `notebook.interrupt-kernel` - Stops a long-running execution.

## 2. Advanced Output Retrieval
**Goal**: Enable multi-modal analysis (Vision) and deeper data introspection.

- [ ] **Image Support (Base64)**: Update `get.active-notebook` to optionally return images (plots, charts) as Base64 strings instead of `[Binary data]`. This unlocks usage with Vision models (Gemini Pro Vision, GPT-4o).
- [ ] **Variable Inspection**: A new action `get.variable` or `get.variables` to inspect specific Python variables (e.g., pandas DataFrame schema, large arrays) without printing them to stdout.

## 3. On-Demand Server Control
**Goal**: Resource efficiency and security.

- [ ] **On-Demand Startup**: Implement the plan detailed in `docs/HANDOVER_ON_DEMAND.md`. Server should only start when requested via command, not automatically on VS Code startup.

## 4. Enhanced Navigation
**Goal**: Improve user visibility of AI actions.

- [ ] **Scroll to Cell**: `notebook.reveal-cell` API to scroll the viewport to the cell the AI is currently working on.
