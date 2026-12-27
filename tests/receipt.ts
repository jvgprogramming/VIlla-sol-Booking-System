import sharp from "sharp";

export function sampleReceipt() {
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="480">
    <rect width="720" height="480" fill="#f8f6f1"/>
    <g fill="#285c4d" font-family="sans-serif" text-anchor="middle">
      <text x="360" y="100" font-size="36">Sample deposit receipt</text>
      <text x="360" y="285" font-size="150" font-weight="bold">DEMO</text>
      <text x="360" y="390" font-size="28">Fictional only · No payment made</text>
    </g></svg>`)).webp().toBuffer();
}
