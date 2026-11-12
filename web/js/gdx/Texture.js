// Texture: imagen o canvas envuelto, con id para el caché de tintes.
let nextId = 1;

export class Texture {
  constructor(source) {
    this.source = source; // HTMLImageElement | HTMLCanvasElement | ImageBitmap
    this.width = source.width ?? source.naturalWidth ?? 0;
    this.height = source.height ?? source.naturalHeight ?? 0;
    this.id = nextId++;
  }

  static fromCanvas(canvas) {
    return new Texture(canvas);
  }
}
