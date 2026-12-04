interface ToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  noteMode: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onToggleNotes: () => void;
  onHint: () => void;
}

export function Toolbar({
  canUndo,
  canRedo,
  noteMode,
  onUndo,
  onRedo,
  onToggleNotes,
  onHint,
}: ToolbarProps) {
  return (
    <div className="toolbar">
      <button type="button" onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)">
        ↶ Undo
      </button>
      <button type="button" onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Y)">
        ↷ Redo
      </button>
      {/* aria-pressed tells screen readers this is an on/off switch. */}
      <button
        type="button"
        className={noteMode ? 'active' : ''}
        onClick={onToggleNotes}
        aria-pressed={noteMode}
        title="Notes (N)"
      >
        ✎ Notes {noteMode ? 'on' : 'off'}
      </button>
      <button type="button" onClick={onHint} title="Hint (H)">
        💡 Hint
      </button>
    </div>
  );
}
