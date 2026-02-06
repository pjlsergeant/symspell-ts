// Faithful port of C# SymSpell.SuggestItem
export class SuggestItem {
  /** The suggested correctly spelled word. */
  public term: string = "";
  /** Edit distance between searched for word and suggestion. */
  public distance: number = 0;
  /** Frequency of suggestion in the dictionary (a measure of how common the word is). */
  public count: number = 0;

  constructor(term: string = "", distance: number = 0, count: number = 0) {
    this.term = term;
    this.distance = distance;
    this.count = count;
  }

  // order by distance ascending, then by frequency count descending
  compareTo(other: SuggestItem): number {
    if (this.distance === other.distance) {
      // other.count.CompareTo(this.count)  — descending by count
      if (other.count > this.count) return 1;
      if (other.count < this.count) return -1;
      return 0;
    }
    return this.distance - other.distance;
  }

  equals(other: SuggestItem): boolean {
    return this.term === other.term;
  }

  toString(): string {
    return `{${this.term}, ${this.distance}, ${this.count}}`;
  }

  shallowCopy(): SuggestItem {
    return new SuggestItem(this.term, this.distance, this.count);
  }
}
