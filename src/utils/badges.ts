import { BadgeId } from '../types/icon';

/**
 * Draws crisp vector emblems onto a Canvas2D context centered at (0, 0),
 * scaled to roughly fit inside [-12, 12] (24x24 design box).
 */
export function drawBadgePath(ctx: CanvasRenderingContext2D, badgeId: BadgeId): void {
  ctx.beginPath();
  switch (badgeId) {
    case 'star': {
      const spikes = 5;
      const outer = 10.2;
      const inner = 4.6;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outer : inner;
        const a = (i * Math.PI) / spikes - Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      break;
    }

    case 'heart': {
      ctx.moveTo(0, 9.2);
      ctx.bezierCurveTo(-11.5, 2.4, -10.5, -8.5, -4.5, -8.5);
      ctx.bezierCurveTo(-1.8, -8.5, -0.4, -6.7, 0, -5.2);
      ctx.bezierCurveTo(0.4, -6.7, 1.8, -8.5, 4.5, -8.5);
      ctx.bezierCurveTo(10.5, -8.5, 11.5, 2.4, 0, 9.2);
      ctx.closePath();
      break;
    }

    case 'documents': {
      // Document sheet with folded corner
      ctx.moveTo(-7, -9.5);
      ctx.lineTo(2.6, -9.5);
      ctx.lineTo(7, -5.1);
      ctx.lineTo(7, 9.5);
      ctx.lineTo(-7, 9.5);
      ctx.closePath();
      break;
    }

    case 'music': {
      // Beamed eighth notes
      ctx.moveTo(-4, 5.2);
      ctx.lineTo(-4, -7.2);
      ctx.lineTo(7, -9.2);
      ctx.lineTo(7, 3.2);
      ctx.lineTo(5, 3.2);
      ctx.lineTo(5, -5.8);
      ctx.lineTo(-2, -4.6);
      ctx.lineTo(-2, 5.2);
      ctx.closePath();
      // Left note head
      ctx.moveTo(-2, 6.2);
      ctx.ellipse(-5.2, 6.4, 3.4, 2.6, -0.3, 0, Math.PI * 2);
      // Right note head
      ctx.moveTo(7, 4.2);
      ctx.ellipse(3.8, 4.4, 3.4, 2.6, -0.3, 0, Math.PI * 2);
      break;
    }

    case 'pictures': {
      // Mountain photo frame
      roundedRectPath(ctx, -9.5, -7.5, 19, 15, 2.5);
      break;
    }

    case 'videos': {
      // Crisp rounded play badge
      roundedRectPath(ctx, -9.5, -7.2, 19, 14.4, 3.2);
      break;
    }

    case 'code': {
      // < / > chevron marks (stroked or filled shapes)
      // Left <
      ctx.moveTo(-4.8, -5.5);
      ctx.lineTo(-10.2, 0);
      ctx.lineTo(-4.8, 5.5);
      ctx.lineTo(-3.2, 3.9);
      ctx.lineTo(-7.1, 0);
      ctx.lineTo(-3.2, -3.9);
      ctx.closePath();
      // Right >
      ctx.moveTo(4.8, -5.5);
      ctx.lineTo(10.2, 0);
      ctx.lineTo(4.8, 5.5);
      ctx.lineTo(3.2, 3.9);
      ctx.lineTo(7.1, 0);
      ctx.lineTo(3.2, -3.9);
      ctx.closePath();
      // Slash /
      ctx.moveTo(1.2, -7.5);
      ctx.lineTo(3.1, -6.9);
      ctx.lineTo(-1.2, 7.5);
      ctx.lineTo(-3.1, 6.9);
      ctx.closePath();
      break;
    }

    case 'games': {
      // Rounded game controller body
      ctx.moveTo(-5.5, -5.5);
      ctx.lineTo(5.5, -5.5);
      ctx.bezierCurveTo(10.2, -5.5, 11, 2.8, 9.8, 6.6);
      ctx.bezierCurveTo(9, 9.2, 6, 9, 4.6, 5.4);
      ctx.lineTo(3.2, 3.2);
      ctx.lineTo(-3.2, 3.2);
      ctx.lineTo(-4.6, 5.4);
      ctx.bezierCurveTo(-6, 9, -9, 9.2, -9.8, 6.6);
      ctx.bezierCurveTo(-11, 2.8, -10.2, -5.5, -5.5, -5.5);
      ctx.closePath();
      break;
    }

    case 'downloads': {
      // Bold downward arrow + tray
      ctx.moveTo(-2.5, -9.2);
      ctx.lineTo(2.5, -9.2);
      ctx.lineTo(2.5, 0.2);
      ctx.lineTo(6.6, 0.2);
      ctx.lineTo(0, 7.2);
      ctx.lineTo(-6.6, 0.2);
      ctx.lineTo(-2.5, 0.2);
      ctx.closePath();
      // Bottom tray
      ctx.moveTo(-9.2, 6.2);
      ctx.lineTo(-6.8, 6.2);
      ctx.lineTo(-6.8, 7.6);
      ctx.lineTo(6.8, 7.6);
      ctx.lineTo(6.8, 6.2);
      ctx.lineTo(9.2, 6.2);
      ctx.lineTo(9.2, 9.6);
      ctx.lineTo(-9.2, 9.6);
      ctx.closePath();
      break;
    }

    case 'cloud': {
      ctx.moveTo(-5.8, 6.5);
      ctx.bezierCurveTo(-10.2, 6.5, -10.8, 0.2, -6.4, -0.5);
      ctx.bezierCurveTo(-6.2, -5.8, -0.5, -7.8, 3.2, -4.4);
      ctx.bezierCurveTo(6.2, -5.6, 9.6, -3.2, 9.2, 0.2);
      ctx.bezierCurveTo(11.4, 2.4, 9.6, 6.5, 6.2, 6.5);
      ctx.closePath();
      break;
    }

    case 'lock': {
      roundedRectPath(ctx, -7.2, -1.5, 14.4, 10.6, 2.4);
      break;
    }

    case 'gear': {
      const teeth = 8;
      const rOut = 9.8;
      const rIn = 6.9;
      for (let i = 0; i < teeth * 2; i++) {
        const a1 = (i * Math.PI) / teeth - Math.PI / (teeth * 2.2);
        const a2 = (i * Math.PI) / teeth + Math.PI / (teeth * 2.2);
        const r = i % 2 === 0 ? rOut : rIn;
        if (i === 0) ctx.moveTo(Math.cos(a1) * r, Math.sin(a1) * r);
        else ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
        ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r);
      }
      ctx.closePath();
      break;
    }

    case 'briefcase': {
      roundedRectPath(ctx, -9.2, -4.5, 18.4, 12.8, 2.2);
      break;
    }

    case 'camera': {
      ctx.moveTo(-9.5, -4.5);
      ctx.lineTo(-4.6, -4.5);
      ctx.lineTo(-3, -7.6);
      ctx.lineTo(3, -7.6);
      ctx.lineTo(4.6, -4.5);
      ctx.lineTo(9.5, -4.5);
      ctx.quadraticCurveTo(10.4, -4.5, 10.4, -3.4);
      ctx.lineTo(10.4, 6.8);
      ctx.quadraticCurveTo(10.4, 7.8, 9.4, 7.8);
      ctx.lineTo(-9.4, 7.8);
      ctx.quadraticCurveTo(-10.4, 7.8, -10.4, 6.8);
      ctx.lineTo(-10.4, -3.4);
      ctx.quadraticCurveTo(-10.4, -4.5, -9.5, -4.5);
      ctx.closePath();
      break;
    }

    case 'archive': {
      roundedRectPath(ctx, -9.2, -8.2, 18.4, 4.6, 1.4);
      ctx.moveTo(-7.8, -2.6);
      ctx.lineTo(7.8, -2.6);
      ctx.lineTo(7.8, 7.2);
      ctx.quadraticCurveTo(7.8, 8.6, 6.4, 8.6);
      ctx.lineTo(-6.4, 8.6);
      ctx.quadraticCurveTo(-7.8, 8.6, -7.8, 7.2);
      ctx.closePath();
      break;
    }

    case 'globe': {
      ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
      break;
    }

    case 'terminal': {
      roundedRectPath(ctx, -9.5, -7.6, 19, 15.2, 2.5);
      break;
    }

    case 'shield': {
      ctx.moveTo(0, -9.8);
      ctx.lineTo(8.5, -6.2);
      ctx.lineTo(8.5, 0.2);
      ctx.bezierCurveTo(8.5, 5.4, 4.2, 8.5, 0, 10);
      ctx.bezierCurveTo(-4.2, 8.5, -8.5, 5.4, -8.5, 0.2);
      ctx.lineTo(-8.5, -6.2);
      ctx.closePath();
      break;
    }

    case 'book': {
      roundedRectPath(ctx, -7.8, -9.2, 15.6, 18.4, 2.2);
      break;
    }

    case 'palette': {
      ctx.moveTo(0, -9.4);
      ctx.bezierCurveTo(6.2, -9.4, 10.2, -5.2, 10.2, -0.2);
      ctx.bezierCurveTo(10.2, 3.6, 7.2, 4.6, 4.4, 4.6);
      ctx.bezierCurveTo(2.4, 4.6, 1.5, 5.6, 2.2, 7.4);
      ctx.bezierCurveTo(2.8, 9.1, 1.2, 10, -1, 10);
      ctx.bezierCurveTo(-6.5, 10, -10.2, 5.4, -10.2, 0);
      ctx.bezierCurveTo(-10.2, -5.5, -5.6, -9.4, 0, -9.4);
      ctx.closePath();
      break;
    }

    case 'database': {
      ctx.moveTo(-8, -6.2);
      ctx.ellipse(0, -6.2, 8, 3, 0, 0, Math.PI * 2);
      ctx.moveTo(-8, -6.2);
      ctx.lineTo(-8, 6.2);
      ctx.bezierCurveTo(-8, 9.8, 8, 9.8, 8, 6.2);
      ctx.lineTo(8, -6.2);
      ctx.closePath();
      break;
    }

    case 'spark': {
      // 4-point diamond glint
      ctx.moveTo(0, -10.2);
      ctx.quadraticCurveTo(1.2, -1.6, 10.2, 0);
      ctx.quadraticCurveTo(1.2, 1.6, 0, 10.2);
      ctx.quadraticCurveTo(-1.2, 1.6, -10.2, 0);
      ctx.quadraticCurveTo(-1.2, -1.6, 0, -10.2);
      ctx.closePath();
      break;
    }

    default:
      break;
  }
}

/**
 * Draws interior cutouts or accent details for complex emblems.
 */
export function drawBadgeDetails(
  ctx: CanvasRenderingContext2D,
  badgeId: BadgeId,
  accentColor: string,
  baseColor: string,
): void {
  ctx.save();
  switch (badgeId) {
    case 'documents': {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(2.6, -9.5);
      ctx.lineTo(2.6, -5.1);
      ctx.lineTo(7, -5.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accentColor;
      for (const y of [-2.2, 1.2, 4.6]) {
        ctx.fillRect(-4.4, y, y === 4.6 ? 5.6 : 8.8, 1.8);
      }
      break;
    }
    case 'pictures': {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(-4.6, -2.8, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-7.2, 5.2);
      ctx.lineTo(-2.4, -0.4);
      ctx.lineTo(1.2, 3);
      ctx.lineTo(4.2, -1.4);
      ctx.lineTo(7.4, 5.2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'videos': {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(-2.6, -4);
      ctx.lineTo(4.8, 0);
      ctx.lineTo(-2.6, 4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'lock': {
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -2.2, 4.2, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, 3.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-0.85, 3.6, 1.7, 3.2);
      break;
    }
    case 'gear': {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, 3.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'camera': {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, 1.6, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = baseColor;
      ctx.beginPath();
      ctx.arc(0, 1.6, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(-1, 0.7, 0.85, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'briefcase': {
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-3.4, -4.5);
      ctx.lineTo(-3.4, -7.2);
      ctx.lineTo(3.4, -7.2);
      ctx.lineTo(3.4, -4.5);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.fillRect(-9.2, 0.2, 18.4, 1.3);
      ctx.fillRect(-2, -0.8, 4, 3.2);
      break;
    }
    case 'archive': {
      ctx.fillStyle = accentColor;
      roundedRectPath(ctx, -3.2, 0.6, 6.4, 2.2, 0.9);
      ctx.fill();
      break;
    }
    case 'games': {
      ctx.fillStyle = accentColor;
      // D-pad
      ctx.fillRect(-5.8, -0.8, 4.2, 1.6);
      ctx.fillRect(-4.5, -2.1, 1.6, 4.2);
      // Buttons
      ctx.beginPath();
      ctx.arc(4.8, -1.6, 1.2, 0, Math.PI * 2);
      ctx.arc(3.0, 0.6, 1.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'globe': {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.4, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8.8, -2.6);
      ctx.lineTo(8.8, -2.6);
      ctx.moveTo(-8.8, 2.6);
      ctx.lineTo(8.8, 2.6);
      ctx.stroke();
      break;
    }
    case 'terminal': {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-5.6, -3.4);
      ctx.lineTo(-1.8, 0);
      ctx.lineTo(-5.6, 3.4);
      ctx.moveTo(0.8, 3.2);
      ctx.lineTo(5.6, 3.2);
      ctx.stroke();
      break;
    }
    case 'shield': {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-3.6, 0.4);
      ctx.lineTo(-0.8, 3.2);
      ctx.lineTo(4.2, -2.8);
      ctx.stroke();
      break;
    }
    case 'book': {
      ctx.fillStyle = accentColor;
      ctx.fillRect(-5.2, -9.2, 1.7, 18.4);
      ctx.fillRect(-1.4, -4.4, 6.2, 1.7);
      ctx.fillRect(-1.4, -1.0, 4.5, 1.6);
      break;
    }
    case 'palette': {
      ctx.fillStyle = accentColor;
      const dots = [
        [-4.5, -2.5],
        [-0.8, -5.2],
        [4.1, -3.6],
        [5.2, 0.8],
        [-4.2, 2.6],
      ];
      for (const [dx, dy] of dots) {
        ctx.beginPath();
        ctx.arc(dx, dy, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'database': {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.6;
      for (const y of [-6.2, -1.8, 2.5]) {
        ctx.beginPath();
        ctx.ellipse(0, y, 7.6, 2.5, 0, y === -6.2 ? 0 : 0.08, y === -6.2 ? Math.PI * 2 : Math.PI - 0.08);
        ctx.stroke();
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

export function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}
