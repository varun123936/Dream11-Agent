import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  ApiResponse,
  ChatDisplayMessage,
  ChatHistoryMessage,
  Match,
  PitchReport,
  PlayerStat,
  ScoutingNote,
  SquadPlayer,
  TeamSquad
} from './models';

type Feature = '' | 'squads' | 'stats' | 'notes' | 'pitch';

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
  activeFeature: Feature = '';
  loading = false;
  error = '';
  statsTeam = 'ALL';
  chatInput = '';
  chatMessages: ChatDisplayMessage[] = [];
  chatLoading = false;
  chatError = '';
  private readonly conversationId = this.createConversationId();

  constructor(private readonly api: ApiService) {}

  ngOnInit(): void {
    this.loading = true;
    this.api.getMatches().subscribe({
      next: response => {
        this.match = response.data[0] ?? null;
        if (!this.match) this.error = 'No match data is available.';
        this.loading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.error = this.getErrorMessage(error, 'Unable to load match information.');
        this.loading = false;
      }
    });
  }

  get matchDate(): string {
    const date = this.match?.match_date;
    return date ? date.slice(0, 10) : '';
  }

  get squadTeams(): TeamSquad[] {
    if (!this.match) return [];
    return [
      {
        code: this.match.team1_code,
        name: this.match.team1_name,
        players: this.squads.filter(player => player.team_code === this.match?.team1_code)
      },
      {
        code: this.match.team2_code,
        name: this.match.team2_name,
        players: this.squads.filter(player => player.team_code === this.match?.team2_code)
      }
    ];
  }

  get filteredStats(): PlayerStat[] {
    return this.statsTeam === 'ALL'
      ? this.stats
      : this.stats.filter(player => player.team_code === this.statsTeam);
  }

  loadSquads(): void {
    this.runFeature(
      'squads',
      () => this.api.getSquads(this.match!.match_id),
      data => this.squads = data
    );
  }

  loadStats(): void {
    this.runFeature(
      'stats',
      () => this.api.getPlayerStats(this.match!.match_id),
      data => this.stats = data
    );
  }

  loadNotes(): void {
    this.runFeature(
      'notes',
      () => this.api.getScoutingNotes(this.match!.match_id),
      data => this.notes = data
    );
  }

  loadPitch(): void {
    this.runFeature(
      'pitch',
      () => this.api.getPitchReport(this.match!.match_id),
      data => this.pitch = data
    );
  }

  sendSuggestion(prompt: string): void {
    this.chatInput = prompt;
    this.sendChat();
  }

  sendChat(): void {
    const message = this.chatInput.trim();
    if (!message || !this.match || this.chatLoading) return;

    const history: ChatHistoryMessage[] = this.chatMessages.slice(-12).map(item => ({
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
        this.chatError = this.getErrorMessage(error, 'The assistant could not answer right now.');
        this.chatLoading = false;
      }
    });
  }

  private runFeature<T>(
    feature: Exclude<Feature, ''>,
    request: () => Observable<ApiResponse<T>>,
    accept: (data: T) => void
  ): void {
    if (!this.match) return;
    this.activeFeature = feature;
    this.loading = true;
    this.error = '';
    request().subscribe({
      next: response => {
        accept(response.data);
        this.loading = false;
      },
      error: (error: HttpErrorResponse) => {
        if (feature === 'pitch' && error.status === 404) {
          this.pitch = null;
          this.loading = false;
          return;
        }
        this.error = this.getErrorMessage(error, 'Unable to retrieve match data.');
        this.loading = false;
      }
    });
  }

  private getErrorMessage(error: HttpErrorResponse, fallback: string): string {
    const payload = error.error;
    if (payload && typeof payload === 'object' && typeof payload.message === 'string') {
      return payload.message;
    }
    return fallback;
  }

  private createConversationId(): string {
    return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}
