const LONGEST_GAP_MS = 30;

export class DragSpeed {
    private at = 0;
    private perSecond = 0;
    private position = 0;

    move(position: number, at: number): number {
        const distance = position - this.position;
        const gap = Math.min(at - this.at, LONGEST_GAP_MS);
        if (gap > 0) this.perSecond = (distance / gap) * 1000;
        this.position = position;
        this.at = at;
        return distance;
    }

    speedAt(at: number): number {
        return at - this.at > LONGEST_GAP_MS ? 0 : this.perSecond;
    }

    start(position: number, at: number): void {
        this.position = position;
        this.at = at;
        this.perSecond = 0;
    }
}
