import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiService } from './api.service';
import { AppComponent } from './app.component';
import {
  ApiResponse,
  ChatReply,
  Match,
  PitchReport,
  PlayerStat,
  ScoutingNote,
  SquadPlayer
} from './models';

describe('AppComponent', () => {
  let api: jasmine.SpyObj<ApiService>;
  let fixture: ReturnType<typeof TestBed.createComponent<AppComponent>>;

  const match: Match = {
    match_id: 1,
    match_name: 'RCB vs GT - IPL 2026 Final',
    season: 2026,
    match_type: 'FINAL',
    match_date: '2026-05-31',
    venue: 'Narendra Modi Stadium, Ahmedabad',
    status: 'COMPLETED',
    team1_code: 'RCB',
    team1_name: 'Royal Challengers Bengaluru',
    team2_code: 'GT',
    team2_name: 'Gujarat Titans'
  };

  const squad: SquadPlayer = {
    match_squad_id: 1,
    selection_type: 'STARTING_XI',
    is_wicketkeeper: false,
    availability_status: 'AVAILABLE',
    fantasy_credits: null,
    team_id: 1,
    team_code: 'RCB',
    team_name: 'Royal Challengers Bengaluru',
    player_id: 1,
    player_name: 'Virat Kohli',
    primary_role: 'BATTER',
    batting_style: 'Right-hand bat',
    bowling_style: null
  };

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', [
      'getMatches',
      'getSquads',
      'getPlayerStats',
      'getScoutingNotes',
      'getPitchReport',
      'chat'
    ]);
    api.getMatches.and.returnValue(of({
      success: true,
      message: 'Matches retrieved successfully',
      data: [match]
    } satisfies ApiResponse<Match[]>));
    api.getSquads.and.returnValue(of({
      success: true,
      message: 'Squads retrieved successfully',
      data: [squad]
    } satisfies ApiResponse<SquadPlayer[]>));
    api.getPlayerStats.and.returnValue(of({
      success: true,
      message: 'Stats retrieved successfully',
      data: []
    } satisfies ApiResponse<PlayerStat[]>));
    api.getScoutingNotes.and.returnValue(of({
      success: true,
      message: 'Notes retrieved successfully',
      data: []
    } satisfies ApiResponse<ScoutingNote[]>));
    api.getPitchReport.and.returnValue(of({
      success: true,
      message: 'Pitch report retrieved successfully',
      data: {
        pitch_report_id: 1,
        pitch_summary: 'Demo pitch',
        batting_friendly: 'HIGH',
        pace_friendly: 'MEDIUM',
        spin_friendly: 'MEDIUM',
        dew_factor: 'MEDIUM',
        expected_first_innings_score: '170-190',
        source_name: 'Demo dataset',
        data_type: 'DEMO'
      } satisfies PitchReport
    } satisfies ApiResponse<PitchReport>));
    api.chat.and.returnValue(of({
      success: true,
      message: 'Chat response generated successfully',
      data: {
        conversation_id: 'chat-test',
        answer: 'This is based on DEMO evidence.',
        tools_used: ['get_player_stats'],
        data_types: ['DEMO']
      } satisfies ChatReply
    }));

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [{ provide: ApiService, useValue: api }]
    }).compileComponents();
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  });

  it('loads the match and displays its teams', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    expect(api.getMatches).toHaveBeenCalled();
    expect(compiled.querySelector('.match-title')?.textContent).toContain('RCB');
    expect(compiled.querySelector('.match-title')?.textContent).toContain('GT');
  });

  it('loads squad details for the selected match', () => {
    const component = fixture.componentInstance;
    component.loadSquads();
    fixture.detectChanges();

    expect(api.getSquads).toHaveBeenCalledWith(1);
    expect(component.squadTeams[0].players[0].player_name).toBe('Virat Kohli');
  });

  it('sends chat with the match id and displays assistant evidence metadata', () => {
    const component = fixture.componentInstance;
    component.chatInput = 'Compare the available batters';
    component.sendChat();
    fixture.detectChanges();

    expect(api.chat).toHaveBeenCalledWith(jasmine.objectContaining({
      match_id: 1,
      message: 'Compare the available batters',
      history: []
    }));
    expect(component.chatMessages[1].content).toBe('This is based on DEMO evidence.');
    expect(component.chatMessages[1].data_types).toEqual(['DEMO']);
  });
});
