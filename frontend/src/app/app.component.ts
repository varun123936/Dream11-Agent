import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Match, PitchReport, PlayerStat, ScoutingNote, SquadPlayer } from './models';

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {
  match: Match | null = null;
  squads: SquadPlayer[] = [];
  stats: PlayerStat[] = [];
  notes: ScoutingNote[] = [];
  pitch: PitchReport | null = null;
  activeFeature = '';
  loading = false;
  error = '';
  statsTeam = 'ALL';

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.loading = true;
    this.api.getMatches().subscribe({
      next: response => {
        this.match = response.data[0] || null;
        this.loading = false;
      },
      error: error => {
        this.error = error.error?.message || 'Unable to load match information.';
        this.loading = false;
      }
    });
  }

  get rcbSquad(): SquadPlayer[] {
    return this.squads.filter(player => player.team_code === 'RCB');
  }

  get gtSquad(): SquadPlayer[] {
    return this.squads.filter(player => player.team_code === 'GT');
  }

  get filteredStats(): PlayerStat[] {
    return this.statsTeam === 'ALL'
      ? this.stats
      : this.stats.filter(player => player.team_code === this.statsTeam);
  }

  loadSquads(): void {
    this.runFeature('squads', () => this.api.getSquads(this.match!.match_id),
      response => this.squads = response.data);
  }

  loadStats(): void {
    this.runFeature('stats', () => this.api.getPlayerStats(this.match!.match_id),
      response => this.stats = response.data);
  }

  loadNotes(): void {
    this.runFeature('notes', () => this.api.getScoutingNotes(this.match!.match_id),
      response => this.notes = response.data);
  }

  loadPitch(): void {
    this.runFeature('pitch', () => this.api.getPitchReport(this.match!.match_id),
      response => this.pitch = response.data);
  }

  private runFeature(
    feature: string,
    request: () => Observable<{ success: boolean; message: string; data: any }>,
    success: (response: { success: boolean; message: string; data: any }) => void
  ): void {
    if (!this.match) return;
    this.activeFeature = feature;
    this.loading = true;
    this.error = '';
    request().subscribe({
      next: (response: { success: boolean; message: string; data: any }) => { success(response); this.loading = false; },
      error: (error: HttpErrorResponse) => {
        this.error = error.error?.message || 'Unable to retrieve data from the API.';
        this.loading = false;
      }
    });
  }
}
