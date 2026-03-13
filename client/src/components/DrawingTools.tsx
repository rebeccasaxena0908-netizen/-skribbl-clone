interface Props {
  color: string; setColor: (c: string) => void;
  brushSize: number; setBrushSize: (s: number) => void;
  onClear: () => void; onUndo: () => void;
  isDrawer: boolean;
}

const COLORS = ['#000000','#ef4444','#f97316','#eab308','#22c55e',
  '#3b82f6','#8b5cf6','#ec4899','#ffffff','#94a3b8'];

export default function DrawingTools({ color, setColor, brushSize, setBrushSize, onClear, onUndo, isDrawer }: Props) {
  if (!isDrawer) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 p-2 bg-gray-100 rounded-lg">
      <div className="flex gap-1 flex-wrap">
        {COLORS.map(c => (
          <button key={c} onClick={() => setColor(c)}
            style={{ backgroundColor: c }}
            className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${color === c ? 'border-gray-800 scale-110' : 'border-gray-300'}`} />
        ))}
      </div>
      <div className="flex items-center gap-2 ml-2">
        <span className="text-xs text-gray-600">Size:</span>
        <input type="range" min={2} max={30} value={brushSize}
          onChange={e => setBrushSize(+e.target.value)}
          className="w-20" />
        <span className="text-xs text-gray-600">{brushSize}</span>
      </div>
      <button onClick={onUndo} className="px-3 py-1 bg-white border rounded text-sm hover:bg-gray-50">↩ Undo</button>
      <button onClick={onClear} className="px-3 py-1 bg-red-100 border border-red-300 text-red-600 rounded text-sm hover:bg-red-200">🗑 Clear</button>
    </div>
  );
}