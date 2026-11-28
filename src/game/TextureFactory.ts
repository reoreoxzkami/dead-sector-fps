import * as THREE from 'three';

export class TextureFactory {
  public static createAsphaltTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#1b1f26';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle aggregate grain
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 22 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Cracks & weathered patches
    ctx.strokeStyle = 'rgba(10, 12, 16, 0.55)';
    ctx.lineWidth = 1.5;
    for (let c = 0; c < 10; c++) {
      ctx.beginPath();
      let cx = Math.random() * 512;
      let cy = Math.random() * 512;
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (Math.random() - 0.5) * 45;
        cy += (Math.random() - 0.5) * 45;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(24, 24);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createBuildingTexture(baseColor: string, windowLitChance = 0.22): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 512);

    // Concrete horizontal seams & weathering
    for (let y = 0; y < 512; y += 32) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(0, y, 256, 2);
    }
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(x, y, 3, 3);
    }

    // Windows grid
    const cols = 4;
    const rows = 8;
    const padX = 16;
    const padY = 14;
    const winW = (256 - padX * (cols + 1)) / cols;
    const winH = (512 - padY * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = padX + c * (winW + padX);
        const wy = padY + r * (winH + padY);
        const lit = Math.random() < windowLitChance;

        ctx.fillStyle = '#0c1118';
        ctx.fillRect(wx - 2, wy - 2, winW + 4, winH + 4);

        if (lit) {
          const grad = ctx.createLinearGradient(wx, wy, wx, wy + winH);
          grad.addColorStop(0, '#fde68a');
          grad.addColorStop(1, '#d97706');
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = '#182230';
        }
        ctx.fillRect(wx, wy, winW, winH);

        // Mullion
        ctx.fillStyle = 'rgba(10, 14, 20, 0.65)';
        ctx.fillRect(wx + winW * 0.48, wy, 2, winH);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createContainerTexture(colorHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 0, 256, 128);

    // Corrugated vertical ribs
    for (let x = 0; x < 256; x += 12) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, 0, 4, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 4, 0, 2, 128);
    }

    // Rust patches
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = 'rgba(120, 53, 15, 0.25)';
      ctx.fillRect(Math.random() * 240, Math.random() * 116, 16, 8);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createHazardTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#27272a';
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = '#eab308';
    for (let i = -128; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i - 48, 128);
      ctx.lineTo(i - 64, 128);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
