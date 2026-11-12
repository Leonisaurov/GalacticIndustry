// GdxArray: array dinámico con la API mínima de com.badlogic.gdx.utils.Array
// que usa el juego (get/add/remove/clear…). Respaldo nativo, sin magia.
export class GdxArray {
  constructor() {
    this.items = [];
  }

  get size() {
    return this.items.length;
  }

  isEmpty() {
    return this.items.length === 0;
  }

  get(index) {
    return this.items[index];
  }

  peek() {
    return this.items[this.items.length - 1];
  }

  add(item) {
    this.items.push(item);
    return item;
  }

  addAll(other) {
    for (let i = 0; i < other.size; i++) this.items.push(other.get(i));
    return this;
  }

  clear() {
    this.items.length = 0;
  }

  contains(item, identity = true) {
    return this.items.includes(item);
  }

  removeIndex(index) {
    const removed = this.items[index];
    this.items.splice(index, 1);
    return removed;
  }

  removeValue(value, identity = true) {
    const i = this.items.indexOf(value);
    if (i >= 0) this.items.splice(i, 1);
    return i >= 0;
  }

  removeAll() {
    this.items.length = 0;
    return this;
  }

  insert(index, item) {
    this.items.splice(index, 0, item);
    return this;
  }

  // Iteración: for (const item of array) / array[i] con método
  [Symbol.iterator]() {
    return this.items[Symbol.iterator]();
  }
}
