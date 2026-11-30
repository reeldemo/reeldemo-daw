/** XML ID tokens valid for xs:ID / IDREF (must start with a letter). */
export class XmlIdAllocator {
  private counter = 0;

  next(prefix: string): string {
    const id = `${prefix}${this.counter}`;
    this.counter += 1;
    return id;
  }
}