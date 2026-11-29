import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  ChatDisplayMessage,
  Match,
  PitchReport,
  PlayerStat,
  ScoutingNote,
  SquadPlayer
} from './models';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule],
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
  chatInput = '';
  chatMessages: ChatDisplayMessage[] = [];
  chatLoading = false;
  chatError = '';
  private readonly conversationId = this.createConversationId();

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

  sendChat(): void {
    const message = this.chatInput.trim();
    if (!message || !this.match || this.chatLoading) return;

    const history = this.chatMessages.slice(-12).map(item => ({
      role: item.role,
      content: item.content
    }));
    this.chatMessages.push({ role: 'user', content: message });
    this.chatInput = '';
    this.chatError = '';
    this.chatLoading = true;

    this.api.chat({
      match_id: this.match.match_id,
      conversation_id: this.conversationId,
      message,
      history
    }).subscribe({
      next: response => {
        this.chatMessages.push({
          role: 'assistant',
          content: response.data.answer,
          tools_used: response.data.tools_used,
          data_types: response.data.data_types
        });
        this.chatLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.chatError = error.error?.message || 'The assistant could not answer right now.';
        this.chatLoading = false;
      }
    });
  }

  private createConversationId(): string {
    return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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
