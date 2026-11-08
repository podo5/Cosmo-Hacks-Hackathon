/**
 * Generates a QR code as an inline SVG string using the `qrcode` package.
 * No external network requests — works fully offline.
 */
import QRCode from "qrcode";

export async function generateQR(text: string): Promise<string> {
  return QRCode.toString(text, {
    type: "svg",
    margin: 2,
    width: 260,
    color: {
      dark: "#172B50",
      light: "#FFFFFF",
    },
  });
}
