import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createCircuitCollab, destroyCircuitCollab, CircuitCollab, type CircuitComponent, type CircuitWire, type CircuitBoard } from '../lib/collaboration/CircuitCollab';
import { createCollabProvider, destroyCollabProvider, type CollabUser, type CollabProvider } from '../lib/collaboration/CollabProvider';

// yjs is NOT mocked here: it is plain offline JS and the state assertions
// below need a real Y.Doc. Only the network edges (y-webrtc, awareness)
// are stubbed; nothing in this file ever calls connect().

vi.mock('y-webrtc', () => ({
  WebrtcProvider: class {
    on() {}
    destroy() {}
    getPeers() { return new Map(); }
  },
}));

vi.mock('y-protocols/awareness.js', () => ({
  Awareness: class {
    clientID = 1;
    setLocalState() {}
    getLocalState() { return null; }
    getStates() { return new Map(); }
    on() {}
  },
}));

describe('CircuitCollab', () => {
  const mockUser = {
    id: 'user-123',
    name: 'Test User',
    color: '#FF6B6B',
  };

  let mockProvider: CollabProvider;

  beforeEach(() => {
    vi.clearAllMocks();
    destroyCollabProvider('project-1', 'user-123');
    mockProvider = createCollabProvider('project-1', mockUser);
  });

  afterEach(() => {
    destroyCollabProvider('project-1', 'user-123');
    destroyCircuitCollab('project-1');
  });

  it('creates CircuitCollab instance', () => {
    const callbacks = {
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    };

    const collab = new CircuitCollab({
      provider: mockProvider,
      ...callbacks,
    });

    expect(collab).toBeDefined();
    collab.dispose();
  });

  it('adds component and notifies callback', () => {
    const callbacks = {
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    };

    const collab = new CircuitCollab({
      provider: mockProvider,
      ...callbacks,
    });

    const componentId = collab.addComponent({
      type: 'led',
      x: 100,
      y: 200,
      rotation: 0,
      properties: { color: 'red' },
    });

    expect(componentId).toBeDefined();
    expect(callbacks.onComponentsChange).toHaveBeenCalled();
    collab.dispose();
  });

  it('updates component and notifies callback', () => {
    const callbacks = {
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    };

    const collab = new CircuitCollab({
      provider: mockProvider,
      ...callbacks,
    });

    const componentId = collab.addComponent({
      type: 'led',
      x: 100,
      y: 200,
      rotation: 0,
      properties: { color: 'red' },
    });

    const result = collab.updateComponent(componentId, { x: 150, y: 250 });

    expect(result).toBe(true);
    expect(callbacks.onComponentsChange).toHaveBeenCalled();
    collab.dispose();
  });

  it('removes component', () => {
    const callbacks = {
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    };

    const collab = new CircuitCollab({
      provider: mockProvider,
      ...callbacks,
    });

    const componentId = collab.addComponent({
      type: 'led',
      x: 100,
      y: 200,
      rotation: 0,
      properties: { color: 'red' },
    });

    const result = collab.removeComponent(componentId);

    expect(result).toBe(true);
    expect(callbacks.onComponentsChange).toHaveBeenCalled();
    collab.dispose();
  });

  it('adds wire', () => {
    const callbacks = {
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    };

    const collab = new CircuitCollab({
      provider: mockProvider,
      ...callbacks,
    });

    const wireId = collab.addWire({
      start: { componentId: 'comp-1', pinName: 'pin1', x: 100, y: 200 },
      end: { componentId: 'comp-2', pinName: 'pin2', x: 200, y: 300 },
      color: '#FF6B6B',
      signalType: 'digital',
    });

    expect(wireId).toBeDefined();
    expect(callbacks.onWiresChange).toHaveBeenCalled();
    collab.dispose();
  });

  it('adds board', () => {
    const callbacks = {
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    };

    const collab = new CircuitCollab({
      provider: mockProvider,
      ...callbacks,
    });

    const boardId = collab.addBoard({
      type: 'arduino-uno',
      x: 50,
      y: 50,
      properties: {},
    });

    expect(boardId).toBeDefined();
    expect(callbacks.onBoardsChange).toHaveBeenCalled();
    collab.dispose();
  });

  it('syncs from local state', () => {
    const callbacks = {
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    };

    const collab = new CircuitCollab({
      provider: mockProvider,
      ...callbacks,
    });

    const components: CircuitComponent[] = [
      { id: 'comp-1', type: 'led', x: 100, y: 200, rotation: 0, properties: {} },
    ];
    const wires: CircuitWire[] = [];
    const boards: CircuitBoard[] = [
      { id: 'board-1', type: 'arduino-uno', x: 50, y: 50, properties: {} },
    ];

    collab.syncFromLocal(components, wires, boards);

    expect(callbacks.onComponentsChange).toHaveBeenCalled();
    expect(callbacks.onBoardsChange).toHaveBeenCalled();
    collab.dispose();
  });

  it('gets current state', () => {
    const callbacks = {
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    };

    const collab = new CircuitCollab({
      provider: mockProvider,
      ...callbacks,
    });

    collab.addComponent({
      type: 'led',
      x: 100,
      y: 200,
      rotation: 0,
      properties: { color: 'red' },
    });

    const state = collab.getState();

    expect(state.components).toHaveLength(1);
    expect(state.components[0].type).toBe('led');
    collab.dispose();
  });

  it('disposes properly', () => {
    const collab = new CircuitCollab({
      provider: mockProvider,
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    });

    collab.dispose();
    // Should not throw on double dispose
    collab.dispose();
  });
});

describe('CircuitCollab factory', () => {
  const mockUser = {
    id: 'user-123',
    name: 'Test User',
    color: '#FF6B6B',
  };

  afterEach(() => {
    destroyCollabProvider('project-1', 'user-123');
    destroyCircuitCollab('project-1');
  });

  it('creates and caches instances', async () => {
    const { createCircuitCollab, getCircuitCollab } = await import('../lib/collaboration/CircuitCollab');
    const mockProvider = createCollabProvider('project-1', mockUser);

    const collab1 = createCircuitCollab(mockProvider, {
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    });
    const collab2 = getCircuitCollab('project-1');

    expect(collab1).toBe(collab2);
    collab1.dispose();
  });

  it('destroys and removes from cache', async () => {
    const { createCircuitCollab, getCircuitCollab, destroyCircuitCollab } = await import('../lib/collaboration/CircuitCollab');
    const mockProvider = createCollabProvider('project-1', mockUser);

    createCircuitCollab(mockProvider, {
      onComponentsChange: vi.fn(),
      onWiresChange: vi.fn(),
      onBoardsChange: vi.fn(),
      onRemoteCursor: vi.fn(),
    });
    destroyCircuitCollab('project-1');
    const collab = getCircuitCollab('project-1');

    expect(collab).toBeUndefined();
  });
});