import qrcode from 'qrcode-generator';
import { isPairingMaterial } from '../identity-pairing/material';

declare global {
  // The dependency declares an unused browser renderer. This mini program
  // builds against WeChat types and draws the encoded modules itself.
  interface CanvasRenderingContext2D {
    fillStyle: string;
    fillRect(x: number, y: number, width: number, height: number): void;
  }
}

const modulePixels = 4;
const quietModules = 4;
const qrVersion = 10;
export const pairingQrSize = (17 + 4 * qrVersion + 2 * quietModules) * modulePixels;

type PairingCanvas = Pick<WechatMiniprogram.CanvasContext, 'setFillStyle' | 'fillRect' | 'draw'>;

export function drawPairingQr(canvas: PairingCanvas, material: string): void {
  if (!isPairingMaterial(material)) throw new Error('Invalid identity pairing material format');
  const matrix = qrcode(qrVersion, 'M');
  matrix.addData(material, 'Byte');
  matrix.make();

  canvas.setFillStyle('#ffffff');
  canvas.fillRect(0, 0, pairingQrSize, pairingQrSize);
  canvas.setFillStyle('#000000');
  for (let row = 0; row < matrix.getModuleCount(); row++) {
    for (let column = 0; column < matrix.getModuleCount(); column++) {
      if (matrix.isDark(row, column)) {
        canvas.fillRect((column + quietModules) * modulePixels, (row + quietModules) * modulePixels, modulePixels, modulePixels);
      }
    }
  }
  canvas.draw();
}
