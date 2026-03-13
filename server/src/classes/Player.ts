export class Player {
  id: string;
  name: string;
  score: number;
  isHost: boolean;
  hasGuessedCorrectly: boolean;

  constructor(id: string, name: string) {
    this.id = id;
    this.name = name;
    this.score = 0;
    this.isHost = false;
    this.hasGuessedCorrectly = false;
  }

  addScore(points: number): void {
    this.score += points;
  }

  resetRound(): void {
    this.hasGuessedCorrectly = false;
  }
}