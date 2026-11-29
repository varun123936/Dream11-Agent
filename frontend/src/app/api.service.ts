import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ChatReply,
  ChatRequest,
  Match,
  PitchReport,
  PlayerStat,
  ScoutingNote,
  SquadPlayer
} from './models';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = 'http://localhost:3000/api';

  constructor(private http: HttpClient) {}

  getMatches(): Observable<ApiResponse<Match[]>> {
    return this.http.get<ApiResponse<Match[]>>(`${this.baseUrl}/matches`);
  }

  getSquads(matchId: number): Observable<ApiResponse<SquadPlayer[]>> {
    return this.http.get<ApiResponse<SquadPlayer[]>>(`${this.baseUrl}/matches/${matchId}/squads`);
  }

  getPlayerStats(matchId: number): Observable<ApiResponse<PlayerStat[]>> {
    return this.http.get<ApiResponse<PlayerStat[]>>(`${this.baseUrl}/matches/${matchId}/player-stats`);
  }

  getScoutingNotes(matchId: number): Observable<ApiResponse<ScoutingNote[]>> {
    return this.http.get<ApiResponse<ScoutingNote[]>>(`${this.baseUrl}/matches/${matchId}/scouting-notes`);
  }

  getPitchReport(matchId: number): Observable<ApiResponse<PitchReport>> {
    return this.http.get<ApiResponse<PitchReport>>(`${this.baseUrl}/matches/${matchId}/pitch-report`);
  }

  chat(request: ChatRequest): Observable<ApiResponse<ChatReply>> {
    return this.http.post<ApiResponse<ChatReply>>(`${this.baseUrl}/ai/chat`, request);
  }
}
