/**
 * Collaboration module - Yjs + WebRTC real-time collaboration.
 *
 * Exports:
 * - CollabProvider: Core provider managing Yjs Doc, WebRTC, Awareness
 * - useCollaboration: React hook for easy integration
 * - CircuitCollab: Circuit Canvas binding
 */

export {
  CollabProvider,
  createCollabProvider,
  getCollabProvider,
  destroyCollabProvider,
  type CollabUser,
  type CollabCursor,
  type CollabState,
} from './CollabProvider';

export {
  useCollaboration,
  type UseCollaborationOptions,
  type UseCollaborationReturn,
} from './useCollaboration';

export {
  CollabProviderWrapper,
  useCollabContext,
  type CollabContextValue,
} from './CollabContext';

// MonacoCollab is deliberately not re-exported here: importing it pulls
// y-monaco, which loads monaco-editor ESM (and its .css files) into every
// consumer of this barrel. Import it directly where the editor mounts
// (src/components/editor/CodeEditor.tsx).

export {
  CircuitCollab,
  createCircuitCollab,
  getCircuitCollab,
  destroyCircuitCollab,
  type CircuitComponent,
  type CircuitWire,
  type CircuitBoard,
  type CircuitCollabOptions,
} from './CircuitCollab';