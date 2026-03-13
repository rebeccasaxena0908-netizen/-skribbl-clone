import { useRef, useEffect, useState, useCallback } from 'react';
import socket from '../socket';
import DrawingTools from './DrawingTools';

interface Props { roomId: string; isDrawer: boolean; }

type Stroke = { x: number; y: number; color: string; size: number; type: 'start' | 'move' | 'end' };

export default function Canvas({ roomId, isDrawer }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const strokeHistory = useRef<Stroke[][]>([]);
  const currentStroke = useRef<Stroke[]>([]);
  const [color, setColor] = useState('#000000');
  const [brushSize, setBrushSize] = useState(5);

  const getCtx = () => canvasRef.current?.getContext('2d') ?? null;

  const drawSegment = useCallback((ctx: CanvasRenderingContext2D, stroke: Stroke, prev?: Stroke) => {
    if (stroke.type === 'start') {
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(stroke.x, stroke.y);
    } else if (stroke.type === 'move' && prev) {
      ctx.lineTo(stroke.x, stroke.y);
      ctx.stroke();
    }
  }, []);

  const redrawAll = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    strokeHistory.current.forEach(strokes => {
      strokes.forEach((s, i) => drawSegment(ctx, s, strokes[i - 1]));
    });
  }, [drawSegment]);

  // Mouse events
  const getPos = (e: React.MouseEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onMouseDown = (e: React.MouseEvent) => {
    if (!isDrawer) return;
    const { x, y } = getPos(e);
    isDrawing.current = true;
    currentStroke.current = [{ x, y, color, size: brushSize, type: 'start' }];
    const ctx = getCtx()!;
    ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = brushSize;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.moveTo(x, y);
    socket.emit('draw_start', { roomId, x, y, color, size: brushSize });
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDrawer || !isDrawing.current) return;
    const { x, y } = getPos(e);
    currentStroke.current.push({ x, y, color, size: brushSize, type: 'move' });
    const ctx = getCtx()!;
    ctx.lineTo(x, y); ctx.stroke();
    socket.emit('draw_move', { roomId, x, y });
  };

  const onMouseUp = () => {
    if (!isDrawer || !isDrawing.current) return;
    isDrawing.current = false;
    strokeHistory.current.push([...currentStroke.current]);
    currentStroke.current = [];
    socket.emit('draw_end', { roomId });
  };

  const handleClear = () => {
    strokeHistory.current = [];
    redrawAll();
    socket.emit('canvas_clear', { roomId });
  };

  const handleUndo = () => {
    strokeHistory.current.pop();
    redrawAll();
    socket.emit('draw_undo', { roomId });
  };

  // Receive drawing events
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    let remoteStroke: Stroke[] = [];

    socket.on('draw_data', (data) => {
      if (isDrawer) return;
      if (data.type === 'start') {
        remoteStroke = [data];
        ctx.beginPath(); ctx.strokeStyle = data.color; ctx.lineWidth = data.size;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.moveTo(data.x, data.y);
      } else if (data.type === 'move') {
        remoteStroke.push(data);
        ctx.lineTo(data.x, data.y); ctx.stroke();
      } else if (data.type === 'end') {
        strokeHistory.current.push([...remoteStroke]);
        remoteStroke = [];
      }
    });

    socket.on('canvas_clear', () => { strokeHistory.current = []; redrawAll(); });
    socket.on('draw_undo', () => { strokeHistory.current.pop(); redrawAll(); });

    return () => { socket.off('draw_data'); socket.off('canvas_clear'); socket.off('draw_undo'); };
  }, [isDrawer, redrawAll]);

  return (
    <div className="flex flex-col gap-2">
      <DrawingTools color={color} setColor={setColor} brushSize={brushSize}
        setBrushSize={setBrushSize} onClear={handleClear} onUndo={handleUndo} isDrawer={isDrawer} />
      <canvas ref={canvasRef} width={800} height={500}
        className="border-2 border-gray-300 rounded-lg bg-white cursor-crosshair"
        style={{ cursor: isDrawer ? 'crosshair' : 'default' }}
        onMouseDown={onMouseDown} onMouseMove={onMouseMove}
        onMouseUp={onMouseUp} onMouseLeave={onMouseUp} />
    </div>
  );
}